import { Component, lazy, Suspense, useEffect, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { api } from './lib/api.ts';
import { calm, cx, site } from './lib/env.ts';
import { Icon, type IconName } from './lib/icons.tsx';
import { followLang, lang, setLang } from './lib/language.ts';
import { A, go, usePath } from './lib/router.tsx';
import { boot, notify, pendingCount, redo, undo, useStatus, wipe } from './lib/store.ts';
import { Btn, IconBtn, LinkCtx, Tabs, Toasts } from './lib/ui.tsx';
import { Login } from './pages/login.tsx';
import { openQuick, QuickHost } from './lib/quick-state.tsx';

type Load = () => Promise<{ default: ComponentType }>;
const loads = { home: () => import('./pages/home.tsx'), habit: () => import('./pages/habit/index.tsx'), planner: () => import('./pages/planner/index.tsx'), college: () => import('./pages/college/index.tsx'), todo: () => import('./pages/todo/index.tsx'), settings: () => import('./pages/settings.tsx'), quick: () => import('./pages/quick.tsx'), over: () => import('./pages/todo/peek.tsx') } satisfies Record<string, Load>;
const Home = lazy(loads.home), Habit = lazy(loads.habit), Planner = lazy(loads.planner), College = lazy(loads.college), Todo = lazy(loads.todo), Settings = lazy(loads.settings), Quick = lazy(loads.quick), Overlays = lazy(loads.over);

type Nav = { href: string; name: string; icon: IconName; ground: string; view: ReactNode };
const NAV: Nav[] = site === 'todolist'
  ? ([['/', 'Hari ini', 'today'], ['/mendatang', 'Mendatang', 'clock'], ['/papan', 'Papan', 'habit'], ['/daftar', 'Daftar', 'todo'], ['/kalender', 'Kalender', 'college']] as const).map(([href, name, icon]) => ({ href, name, icon, ground: 'paper', view: <Todo /> }))
  : [{ href: '/', name: 'Hari ini', icon: 'today', ground: 'paper', view: <Home /> }, { href: '/habit', name: 'Habit', icon: 'habit', ground: 'ember', view: <Habit /> }, { href: '/planner', name: 'Planner', icon: 'planner', ground: 'board', view: <Planner /> }, { href: '/college', name: 'College', icon: 'college', ground: 'ink', view: <College /> }, { href: '/todolist', name: 'Todolist', icon: 'todo', ground: 'paper', view: <Todo /> }];
const pick = (path: string) => { if (path.startsWith('/setelan')) return null; const s = `/${path.split('/')[1] ?? ''}`; return NAV.find((n) => n.href === s) ?? (site === 'todolist' && /^\/(proyek|t)$/.test(s) ? NAV[3] : undefined); };

export function setTheme(t: 'light' | 'dark' | 'auto', at?: { x: number; y: number }) {
  const real = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t, root = document.documentElement;
  try { if (t === 'auto') localStorage.removeItem('theme'); else localStorage.setItem('theme', t); } catch { /* private window */ }
  const swap = () => { root.dataset.theme = real; dispatchEvent(new Event('theme')); };
  if (root.dataset.theme === real) return; if (!document.startViewTransition || calm() || !at) return swap();
  const v = document.startViewTransition(() => flushSync(swap)), r = Math.hypot(Math.max(at.x, innerWidth - at.x), Math.max(at.y, innerHeight - at.y));
  void v.ready.then(() => root.animate({ clipPath: [`circle(0 at ${at.x}px ${at.y}px)`, `circle(${r}px at ${at.x}px ${at.y}px)`] }, { duration: 520, easing: 'cubic-bezier(.05,.7,.1,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => undefined);
}
export const crossTo = async () => { try { location.href = (await api<{ url: string }>('handoff', {})).url; } catch (e) { notify((e as Error).message, { tone: 'error' }); } };

class Guard extends Component<{ children: ReactNode; at: string }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidUpdate(p: { at: string }) { if (p.at !== this.props.at && this.state.err) this.setState({ err: null }); }
  render() { return this.state.err ? <div className="wrap sec"><div className="empty"><p className="empty-t">Halaman ini gagal ditampilkan</p><p>Data Anda aman, yang bermasalah hanya tampilannya. Muat ulang halaman ini. Pesan teknisnya: {this.state.err.message}</p><Btn look="solid" onClick={() => location.reload()}>Muat ulang</Btn></div></div> : this.props.children; }
}
function Sync() {
  const s = useStatus(); if (s.state === 'ok') return null;
  return <span className={cx('sync', s.state)} role="status">{s.state === 'saving' ? 'Menyimpan' : `Luring${s.pending ? `, ${s.pending} menunggu` : ''}`}</span>;
}
function Shell() {
  const { path } = usePath(), nav = pick(path), ground = nav?.ground ?? 'paper', at = nav ? NAV.indexOf(nav) : -1, [theme, setT] = useState(document.documentElement.dataset.theme);
  useEffect(() => { const f = () => setT(document.documentElement.dataset.theme); addEventListener('theme', f); return () => removeEventListener('theme', f); }, []);
  useEffect(() => { document.title = path.startsWith('/setelan') ? 'Setelan' : nav ? (nav.href === '/' ? (site === 'todolist' ? 'Todolist' : 'Schedule') : `${nav.name}, ${site === 'todolist' ? 'Todolist' : 'Schedule'}`) : 'Tidak ditemukan'; }, [nav, path]);
  useEffect(() => { const c = getComputedStyle(document.querySelector('.mast')!).getPropertyValue('--band').trim(); document.querySelector('meta[name=theme-color]')?.setAttribute('content', c); }, [ground, theme]);
  useEffect(() => { const t = setTimeout(() => { for (const [k, f] of Object.entries(loads)) if (site === 'schedule' || ['todo', 'settings', 'quick', 'over'].includes(k)) void f(); }, 1200); return () => clearTimeout(t); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement, typing = !!el.closest('input:not([type=radio]):not([type=checkbox]),textarea,select,[contenteditable=true]'), mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (mod && k === 'k') { e.preventDefault(); openQuick(); return; }
      if (typing || document.querySelector('dialog[open]')) return;
      if (mod && k === 'z') { e.preventDefault(); if (!(e.shiftKey ? redo() : undo())) notify(e.shiftKey ? 'Tidak ada yang bisa diulang.' : 'Tidak ada yang bisa dibatalkan.'); return; }
      if (mod || e.altKey || el.closest('[data-keys]')) return;
      if (k === 'n' || k === '/') { e.preventDefault(); openQuick(); } else if (k === '?') go('/setelan#pintasan'); else if (/^[1-5]$/.test(k) && NAV[+k - 1]) go(NAV[+k - 1].href);
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  return <div className="shell" data-ground={ground}>
    <a className="skip" href="#isi">Lewati ke isi</a>
    <header className="mast"><div className="mast-in"><A className="brand" href="/">{site === 'todolist' ? 'Todolist' : 'Schedule'}</A>
      <Tabs label="Halaman utama" active={nav?.href ?? ''} items={NAV.map((n) => [n.href, n.name] as const)} />
      <div className="mast-r"><Sync /><button type="button" className="note-btn" onClick={() => openQuick()}>Catat <kbd>N</kbd></button>
        <IconBtn icon="swap" label={site === 'todolist' ? 'Pindah ke Schedule' : 'Pindah ke alamat Todolist'} onClick={() => void crossTo()} />
        <button type="button" className="ib lang-b" title={lang === 'id' ? 'Switch to English' : 'Ganti ke bahasa Indonesia'} aria-label={lang === 'id' ? 'EN, switch to English' : 'ID, ganti ke bahasa Indonesia'} onClick={() => void setLang(lang === 'id' ? 'en' : 'id')}>{lang === 'id' ? 'EN' : 'ID'}</button>
        <IconBtn icon={theme === 'dark' ? 'sun' : 'moon'} label={theme === 'dark' ? 'Pakai tema terang' : 'Pakai tema gelap'} onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); setTheme(theme === 'dark' ? 'light' : 'dark', { x: b.x + b.width / 2, y: b.y + b.height / 2 }); }} />
        <A className="ib" href="/setelan" aria-label="Setelan" title="Setelan"><Icon n="gear" /></A></div></div></header>
    <main id="isi" className="main" tabIndex={-1}><Guard at={path}><Suspense fallback={<div className="wrap sec"><p className="muted" role="status">Membuka halaman</p></div>}>
      {path.startsWith('/setelan') ? <Settings /> : nav ? <div key={nav.href === '/' || site === 'schedule' ? nav.href : 'todo'}>{nav.view}</div> : <div className="wrap sec"><div className="empty"><p className="empty-t">Halaman {path} tidak ada</p><p>Alamatnya mungkin salah ketik atau sudah dipindah.</p><Btn look="solid" onClick={() => go('/')}>Buka Hari ini</Btn></div></div>}</Suspense></Guard></main>
    <button type="button" className="fab" onClick={() => openQuick()}><Icon n="plus" />Catat</button>
    <nav className="dock" aria-label="Halaman utama" style={{ '--n': NAV.length, '--at': Math.max(0, at) } as CSSProperties}>{at >= 0 && <i />}{NAV.map((n) => <A key={n.href} href={n.href} aria-current={n === nav ? 'page' : undefined}><Icon n={n.icon} size={22} />{n.name}</A>)}</nav>
    <QuickHost><Suspense fallback={null}><Quick /></Suspense></QuickHost><Suspense fallback={null}><Overlays /></Suspense><Toasts /></div>;
}
export function App() {
  const s = useStatus(), [phase, setPhase] = useState<'wait' | 'in' | 'login' | 'down'>('wait');
  const start = () => { setPhase('wait'); void boot().then((ok) => setPhase(ok ? 'in' : 'login'), () => setPhase('down')); };
  useEffect(start, []);
  useEffect(() => { if (s.state !== 'login') return; if (!pendingCount()) void wipe(); setPhase('login'); }, [s.state]);
  useEffect(() => { if (phase === 'in' && s.ready) followLang(); }, [phase, s.ready]);
  if (phase === 'login') return <Login />;
  if (phase === 'wait' || (phase === 'in' && !s.ready)) return <div className="boot" role="status"><b>{site === 'todolist' ? 'Todolist' : 'Schedule'}</b><i /><span>{s.state === 'offline' ? 'Belum tersambung ke server' : 'Membuka catatan Anda'}</span>{s.state === 'offline' && <Btn onClick={() => location.reload()}>Coba lagi</Btn>}</div>;
  if (phase === 'down') return <div className="boot"><b>Tidak bisa dibuka</b><span>Periksa sambungan internet Anda.</span><Btn onClick={() => location.reload()}>Coba lagi</Btn></div>;
  return <LinkCtx value={{ A }}><Shell /></LinkCtx>;
}
