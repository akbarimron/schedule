import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { hoursAction, taskAction, txAction, type Action } from '../../../shared/actions.ts';
import { nowMin, today } from '../../../shared/dates.ts';
import { guessIntent, parseHours, parseTask, parseTx } from '../../../shared/parse.ts';
import { cx, site, todoBase } from '../lib/env.ts';
import { Icon } from '../lib/icons.tsx';
import { photo, record } from '../lib/media.ts';
import { closeQuick, useQuick, type QuickMode } from '../lib/quick-state.tsx';
import { A, usePath } from '../lib/router.tsx';
import { act, notify, setting, useAll } from '../lib/store.ts';
import { Btn, IconBtn, Seg, Sheet } from '../lib/ui.tsx';
import { useAi, type Turn } from '../lib/use-ai.ts';
import './quick.css';

const MODES = (site === 'todolist' ? [['task', 'Tugas'], ['ask', 'Tanya AI']] : [['money', 'Uang'], ['hours', 'Jam'], ['task', 'Tugas'], ['ask', 'Tanya AI']]) as [QuickMode, string][];
const HINT: Record<string, string> = { money: 'makan 25rb bca', hours: 'tidur 22-5, kuliah 8-10, belajar 10-12', task: 'kumpul laporan besok jam 9 #organisasi !1', ask: 'susun jadwal besok dari tugas saya' };
const SAY: Record<string, string> = { money: 'Tulis jumlah, untuk apa, dan dompetnya. Contoh: bakso 10k+5k cash kemarin.', hours: 'Tulis kegiatan dengan jamnya, pisahkan dengan koma.', task: 'Tanggal, jam, #proyek, dan !1 sampai !3 langsung dikenali.', ask: 'AI membaca catatan Anda dan menyiapkan perubahan. Tidak ada yang tersimpan sebelum Anda setujui.' };

export function AiTurns({ turns, toggle, save, busy }: { turns: Turn[]; toggle: (i: number, j: number) => void; save: (i: number) => void; busy: boolean }) {
  return <ol className="turns" aria-live="polite">{turns.map((t, i) => <li key={i}>{t.me && <p className="t-me">{t.me}</p>}{t.error ? <p className="t-err" role="alert">{t.error}</p> : t.say ? <p className="t-say">{t.say}</p> : busy && i === turns.length - 1 ? <p className="t-wait"><i />Membaca catatan Anda</p> : null}
    {!!t.actions?.length && <div className="t-acts"><ul>{t.actions.map(({ a, on }, j) => <li key={j}><label><input type="checkbox" checked={on} disabled={t.saved !== undefined} onChange={() => toggle(i, j)} /><span><b>{a.label}</b>{a.detail && <small>{a.detail}</small>}</span></label></li>)}</ul>{t.saved === undefined ? <Btn look="solid" disabled={!t.actions.some((x) => x.on)} onClick={() => save(i)}>Simpan {t.actions.filter((x) => x.on).length} perubahan</Btn> : <p className="strong">{t.saved} perubahan tersimpan.</p>}</div>}</li>)}</ol>;
}
export default function Quick() {
  const q = useQuick(), { path } = usePath(), [text, setText] = useState(''), [mode, setMode] = useState<QuickMode>('auto'), inp = useRef<HTMLTextAreaElement>(null), ai = useAi(), [level, setLevel] = useState<number | null>(null), rec = useRef<Awaited<ReturnType<typeof record>> | null>(null), file = useRef<HTMLInputElement>(null);
  const wallets = useAll('wallet'), tcats = useAll('tcat'), txs = useAll('tx'), cats = useAll('cat'), projects = useAll('proj'), tasks = useAll('task');
  useEffect(() => { if (q.open) { setText(q.text); setMode(q.mode); const t = setTimeout(() => { const el = inp.current; el?.focus(); el?.setSelectionRange(el.value.length, el.value.length); }, 60); return () => clearTimeout(t); } rec.current?.cancel(); rec.current = null; setLevel(null); return undefined; }, [q.open, q.text, q.mode]);
  const date = q.date ?? today();
  const found = useMemo(() => {
    const active = wallets.filter((w) => !w.off), defWallet = setting('defWallet', '') || active[0]?.id, lines = text.split(/\n|;/).map((x) => x.trim()).filter(Boolean);
    const money = (): Action[] => { const past = txs.slice(-300).reverse(); return lines.flatMap((l) => { const g = parseTx(l, { wallets: active, cats: tcats.filter((c) => !c.off), past, base: date, defWallet }); return g ? [txAction(g, { wallets, tcats })] : []; }); };
    const hours = () => { const r = parseHours(text, cats.filter((c) => !c.off)); return { a: r.items.length ? [hoursAction(r.items, date, cats, date === today() ? nowMin() : undefined)] : [], missed: r.missed }; };
    const task = (): Action[] => lines.map((l) => taskAction(parseTask(l, { projects: projects.filter((p) => !p.off), base: date }), projects));
    let m = mode; if (m === 'auto') { const g = guessIntent(text); m = site === 'todolist' ? (g === 'ask' ? 'ask' : 'task') : g; if (site !== 'todolist' && g === 'task') { if (hours().a.length && !hours().missed.length) m = 'hours'; else if (path.startsWith('/planner') && money().length) m = 'money'; else if (!text.trim()) m = path.startsWith('/planner') ? 'money' : path.startsWith('/habit') ? 'hours' : 'task'; } }
    const h = m === 'hours' ? hours() : null; return { mode: m, actions: !text.trim() || m === 'ask' ? [] : m === 'money' ? money() : m === 'hours' ? h!.a : task(), missed: h?.missed ?? [] };
  }, [text, mode, wallets, tcats, txs, cats, projects, date, path]);
  const hits = useMemo(() => { const s = text.trim().toLowerCase(); if (s.length < 2) return []; const has = (x: string) => x.toLowerCase().includes(s); return [...projects.filter((p) => !p.off && has(p.name)).slice(0, 3).map((p) => ({ k: p.id, t: p.name, d: 'proyek', h: `${todoBase}/daftar?p=${p.id}` })), ...tasks.filter((t) => has(t.title)).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0)).slice(0, 5).map((t) => ({ k: t.id, t: t.title, d: t.done ? 'selesai' : 'tugas', h: `${todoBase || '/'}${todoBase ? '' : ''}?t=${t.id}` })), ...(site === 'todolist' ? [] : txs.filter((t) => t.note && has(t.note)).slice(-3).reverse().map((t) => ({ k: t.id, t: t.note!, d: `transaksi ${t.date}`, h: `/planner/transaksi?q=${encodeURIComponent(t.note!)}` })))]; }, [text, projects, tasks, txs]);
  const submit = (e?: FormEvent, more = false) => {
    e?.preventDefault(); if (found.mode === 'ask') { if (!text.trim() || ai.busy) return; setMode('ask'); void ai.ask(text.trim(), { date: q.date, week: q.week }); setText(''); return; }
    if (!found.actions.length) { if (text.trim()) notify(found.mode === 'money' ? 'Jumlah uangnya belum terbaca. Contoh: makan 25rb.' : 'Jamnya belum terbaca. Contoh: tidur 22-5.', { tone: 'error' }); return; }
    act(found.actions.flatMap((a) => a.ops), found.actions.length === 1 ? found.actions[0].label : `${found.actions.length} catatan tersimpan`); setText(''); if (more) inp.current?.focus(); else closeQuick();
  };
  const talk = async () => {
    if (rec.current) { const r = rec.current; rec.current = null; setLevel(null); try { const audio = await r.stop(); setMode('ask'); void ai.ask('', { audio, date: q.date, week: q.week }); } catch { notify('Rekaman tidak bisa dibaca. Coba ulangi.', { tone: 'error' }); } return; }
    try { rec.current = await record(setLevel); setLevel(0); } catch { notify('Mikrofon tidak diizinkan. Buka izinnya di pengaturan peramban untuk alamat ini.', { tone: 'error' }); }
  };
  const shot = async (f?: File) => { if (!f) return; try { const image = await photo(f); setMode('ask'); void ai.ask(text.trim(), { image, shown: text.trim() || 'Foto struk' }); setText(''); } catch (e) { notify((e as Error).message, { tone: 'error' }); } };
  return <Sheet open={q.open} onClose={closeQuick} title="Catat atau cari" className="quick" foot={<><Btn look="solid" onClick={() => submit()} disabled={found.mode === 'ask' ? !text.trim() || ai.busy : !found.actions.length}>{found.mode === 'ask' ? 'Kirim ke AI' : 'Simpan'}</Btn>{ai.busy && <Btn onClick={ai.cancel}>Hentikan</Btn>}<span className="grow" />
    {site !== 'todolist' && <><IconBtn icon="camera" label="Foto struk belanja" onClick={() => file.current?.click()} /><input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void shot(e.target.files?.[0]); e.target.value = ''; }} /></>}
    <button type="button" className={cx('btn btn-line talk', level !== null && 'on')} onClick={() => void talk()} disabled={ai.busy}><Icon n="mic" size={18} />{level === null ? 'Bicara' : 'Selesai bicara'}{level !== null && <i style={{ transform: `scaleX(${0.08 + level * 0.92})` }} />}</button></>}>
    <form onSubmit={submit}><textarea ref={inp} data-first="" className="q-in" rows={text.includes('\n') ? 4 : 2} aria-label="Yang ingin dicatat atau dicari" placeholder={HINT[found.mode]} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && (e.ctrlKey || !e.shiftKey)) { e.preventDefault(); submit(undefined, e.ctrlKey); } }} /></form>
    <Seg label="Dicatat sebagai" value={found.mode} options={MODES} onChange={(m) => { setMode(m); inp.current?.focus(); }} />
    {found.actions.length > 0 ? <ul className="q-prev">{found.actions.map((a, i) => <li key={i}><b>{a.label}</b>{a.detail && <span>{a.detail}</span>}</li>)}</ul> : <p className="muted small">{SAY[found.mode]}</p>}
    {found.missed.length > 0 && <p className="t-err">Belum dikenali: {found.missed.join(', ')}. Nama kegiatan harus ada di daftar kategori Anda.</p>}
    {found.mode === 'ask' && ai.turns.length > 0 && <AiTurns {...ai} />}
    {hits.length > 0 && <div><h3>Ditemukan</h3><ul className="list q-hits">{hits.map((h) => <li key={h.k}>{h.h.startsWith('/app/') ? <a href={h.h}>{h.t}<span>{h.d}</span></a> : <A href={h.h} onClick={closeQuick}>{h.t}<span>{h.d}</span></A>}</li>)}</ul></div>}
    <p className="muted small q-keys">Enter menyimpan, Shift Enter baris baru, Ctrl Enter menyimpan lalu mencatat lagi.</p></Sheet>;
}
