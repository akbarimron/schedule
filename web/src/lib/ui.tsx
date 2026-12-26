import { createContext, use, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { num, parseSum, rp } from '../../../shared/money.ts';
import { calm, cx } from './env.ts';
import { Icon, type IconName } from './icons.tsx';
import { dismiss, undo, useNotices } from './store.ts';

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { look?: 'solid' | 'ink' | 'line' | 'quiet' | 'danger'; icon?: IconName; small?: boolean };
export const Btn = ({ look = 'line', icon, small, className, children, ...p }: BtnProps) => <button type="button" {...p} className={cx('btn', `btn-${look}`, small && 'btn-s', className)}>{icon && <Icon n={icon} size={small ? 16 : 18} />}{children}</button>;
export const IconBtn = ({ icon, label, size = 20, className, ...p }: Omit<BtnProps, 'icon' | 'look'> & { icon: IconName; label: string; size?: number }) => <button type="button" aria-label={label} title={label} {...p} className={cx('ib', className)}><Icon n={icon} size={size} /></button>;

export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return <label className={cx('field', className)}><span className="field-l">{label}</span>{children}{error ? <span className="field-e" role="alert">{error}</span> : hint ? <span className="field-h">{hint}</span> : null}</label>;
}
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input autoComplete="off" data-first={p.autoFocus ? '' : undefined} {...p} className={cx('in', className)} />;
export const Area = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} className={cx('in', 'area', className)} />;
export const Select = ({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <span className={cx('selw', className)}><select {...p} className="in">{children}</select><Icon n="down" size={14} /></span>;
/** Text that saves when the person leaves it or presses Enter. */
export function LiveInput({ value, onSave, area, rows = 3, ...p }: { value: string; onSave: (v: string) => void; area?: boolean; rows?: number } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [v, setV] = useState(value), kept = useRef(value); useEffect(() => { if (value !== kept.current) { kept.current = value; setV(value); } }, [value]);
  const done = () => { const x = v.trim(); if (x !== kept.current) { kept.current = x; onSave(x); } };
  const same = { ...p, value: v, className: cx('in', area && 'area', p.className), onBlur: done } as object;
  return area ? <textarea rows={rows} {...same} onChange={(e) => setV(e.target.value)} /> : <input autoComplete="off" {...same} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { done(); (e.target as HTMLInputElement).blur(); } if (e.key === 'Escape') { setV(kept.current); e.stopPropagation(); } p.onKeyDown?.(e); }} />;
}
/** Accepts 25rb, 7k+5k, 3x15rb and shows what it understood. */
export function MoneyInput({ value, onValue, commit, ref, ...p }: { value: number | undefined; onValue: (n: number | undefined) => void; commit?: boolean; ref?: Ref<HTMLInputElement> } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [t, setT] = useState(value === undefined ? '' : num(value)), focus = useRef(false), last = useRef(value);
  useEffect(() => { if (value !== last.current) { last.current = value; if (!focus.current) setT(value === undefined ? '' : num(value)); } }, [value]);
  const got = t.trim() === '' ? undefined : parseSum(t) ?? undefined, odd = t.trim() !== '' && got === undefined;
  const give = (n: number | undefined) => { last.current = n; onValue(n); };
  return <span className="money"><input ref={ref} inputMode="text" autoComplete="off" placeholder="0" data-first={p.autoFocus ? '' : undefined} {...p} className={cx('in', 'nums', p.className)} aria-invalid={odd || undefined} value={t} onFocus={(e) => { focus.current = true; e.target.select(); p.onFocus?.(e); }}
    onChange={(e) => { setT(e.target.value); if (!commit) { const s = e.target.value.trim(), n = s === '' ? undefined : parseSum(s); if (n !== null) give(n); } }}
    onBlur={(e) => { focus.current = false; if (!odd) { if (commit && got !== last.current) give(got); setT(got === undefined ? '' : num(got)); } p.onBlur?.(e); }} onKeyDown={(e) => { if (e.key === 'Enter' && commit) (e.target as HTMLInputElement).blur(); p.onKeyDown?.(e); }} />
    {/[+x*×a-z]/i.test(t) && got !== undefined && <span className="money-n">{rp(got)}</span>}{odd && <span className="money-n bad">Belum terbaca. Contoh: 25rb atau 7k+5k</span>}</span>;
}
export function Seg<T extends string>({ value, options, onChange, label, className }: { value: T; options: readonly (readonly [T, ReactNode])[]; onChange: (v: T) => void; label: string; className?: string }) {
  const name = useId();
  return <div className={cx('seg', className)} role="radiogroup" aria-label={label}>{options.map(([v, t]) => <label key={v} className={cx(v === value && 'on')}><input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} />{t}</label>)}</div>;
}
export const Switch = ({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) => <label className="switch"><input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} /><i /><span>{label}</span></label>;
export const Tick = ({ on, onChange, label, color }: { on: boolean; onChange: (v: boolean) => void; label: string; color?: string }) => <label className={cx('tick', on && 'on')} style={color ? { ['--tc' as string]: color } : undefined}><input type="checkbox" checked={on} aria-label={label} onChange={(e) => onChange(e.target.checked)} /><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} /></svg></label>;

export const SWATCH = ['#d23c07', '#f09a3e', '#f0c63c', '#b98512', '#7dab58', '#11694a', '#3fbf5a', '#3f8690', '#7aa0e6', '#2b5fc4', '#3d2b86', '#a84f7f', '#77264f', '#9d2b35', '#7a4a1c', '#8a7d6c'];
export function ColorPick({ value, onChange }: { value?: string; onChange: (c: string) => void }) {
  return <div className="colors" role="group" aria-label="Warna">{SWATCH.map((c) => <button type="button" key={c} style={{ background: c }} className={cx(c === value && 'on')} aria-label={`Warna ${c}`} aria-pressed={c === value} onClick={() => onChange(c)} />)}<label className="color-own" title="Warna lain"><input type="color" value={value ?? '#d23c07'} onChange={(e) => onChange(e.target.value)} aria-label="Pilih warna lain" /></label></div>;
}
const lum = (h: string) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const inks = new Map<string, string>();
/** Dark or light text, whichever reads better on this colour. */
export const inkOn = (hex?: string) => { const h = hex && /^#[\da-f]{6}$/i.test(hex) ? hex : '#8a7d6c'; let v = inks.get(h); if (!v) { const l = lum(h); v = (l + 0.05) / 0.0555 > 1.02 / (l + 0.05) ? '#120e0a' : '#fffaf3'; inks.set(h, v); } return v; };

/** Dialog on the native element: focus stays inside, Escape closes, the page behind is inert. */
export function Sheet({ open, onClose, title, children, foot, wide, className }: { open: boolean; onClose: () => void; title: string; children: ReactNode; foot?: ReactNode; wide?: boolean; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId(), [show, setShow] = useState(open); if (open && !show) setShow(true);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) { d.showModal(); d.dataset.on = '1'; d.querySelector<HTMLElement>('[data-first]')?.focus(); }
    if (!open && d.open) { delete d.dataset.on; const t = setTimeout(() => { d.close(); setShow(false); }, calm() ? 0 : 200); return () => clearTimeout(t); }
  }, [open, show]);
  if (!show) return null;
  return <dialog ref={ref} className={cx('sheet', wide && 'sheet-w', className)} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
    <div className="sheet-in"><header><h2 id={id}>{title}</h2><IconBtn icon="close" label="Tutup" onClick={onClose} /></header><div className="sheet-b">{children}</div>{foot && <footer>{foot}</footer>}</div></dialog>;
}
export type MenuItem = { label: string; icon?: IconName; color?: string; run: () => void; danger?: boolean; off?: boolean } | null;
/** Puts a floating box next to `b`, on the side with room. Whatever does not fit scrolls inside it. */
export function dockTo(p: HTMLElement, b: DOMRect, gap = 6, left = false) {
  p.style.maxHeight = ''; const w = p.offsetWidth, h = p.scrollHeight + 2, low = innerHeight - b.bottom - gap - 8, top = b.top - gap - 8, under = h <= low || low >= top, room = Math.max(140, under ? low : top), tall = Math.min(h, room);
  p.style.maxHeight = `${room}px`; p.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, left ? b.left : b.right - w))}px`; p.style.top = `${Math.max(8, under ? b.bottom + gap : b.top - gap - tall)}px`;
}
export function Menu({ label, items, icon = 'more', children, className, look, size }: { label: string; items: MenuItem[] | (() => MenuItem[]); icon?: IconName; children?: ReactNode; className?: string; look?: BtnProps['look']; size?: number }) {
  const id = useId(), pop = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null), [open, setOpen] = useState(false), [q, setQ] = useState(''), all = typeof items === 'function' ? (open ? items() : []) : items, long = all.length > 14, s = q.trim().toLowerCase(), list = s ? all.filter((x) => x?.label.toLowerCase().includes(s)) : all;
  useLayoutEffect(() => { if (open) { dockTo(pop.current!, btn.current!.getBoundingClientRect()); const f = pop.current!.querySelector<HTMLElement>(matchMedia('(pointer:coarse)').matches ? 'button:not(:disabled)' : 'input,button:not(:disabled)'); f?.focus({ preventScroll: true }); } else setQ(''); }, [open]);
  useEffect(() => { if (!open) return; const near = (e: Event) => { if (!pop.current?.contains(e.target as Node)) pop.current?.hidePopover(); }; addEventListener('scroll', near, { capture: true, passive: true }); addEventListener('resize', near); return () => { removeEventListener('scroll', near, true); removeEventListener('resize', near); }; }, [open]);
  const move = (e: KeyboardEvent) => { const l = [...pop.current!.querySelectorAll<HTMLElement>('input,button:not(:disabled)')], i = l.indexOf(document.activeElement as HTMLElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]?.focus(); } if (e.key === 'Tab') pop.current!.hidePopover(); if (e.key === 'Enter' && document.activeElement?.tagName === 'INPUT') { e.preventDefault(); pop.current!.querySelector<HTMLElement>('button:not(:disabled)')?.click(); } };
  return <><button ref={btn} type="button" popoverTarget={id} aria-haspopup="menu" aria-expanded={open} aria-label={children ? undefined : label} title={children ? undefined : label} className={cx(children ? `btn btn-${look ?? 'line'}` : 'ib', className)}>{children ?? <Icon n={icon} size={size} />}</button>
    <div ref={pop} id={id} popover="auto" role="menu" aria-label={label} className="menu" onKeyDown={move} onToggle={(e) => { if (e.target === pop.current) setOpen((e.nativeEvent as ToggleEvent).newState === 'open'); }}>
      {long && <input className="menu-q" type="search" aria-label="Cari di pilihan ini" placeholder="Cari" value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)} />}{list.map((it, i) => (it ? <button type="button" role="menuitem" key={it.label} disabled={it.off} className={cx(it.danger && 'danger')} onClick={() => { pop.current!.hidePopover(); it.run(); }}>{it.color && <i className="dot" style={{ background: it.color }} />}{it.icon && <Icon n={it.icon} size={17} />}<span>{it.label}</span></button> : <hr key={i} />))}{s && !list.length && <p className="muted small">Tidak ada yang cocok.</p>}</div></>;
}
export function Toasts() {
  const list = useNotices(), ref = useRef<HTMLDivElement>(null), home = useRef<Node | null>(null);
  // a modal dialog makes everything outside it dead, so the notice moves into the dialog while one is open
  const place = () => { const d = ref.current, to = [...document.querySelectorAll('dialog[open]')].at(-1) ?? home.current; if (!d || !to || d.parentNode === to) return; to.appendChild(d); if (d.childElementCount) try { d.showPopover(); } catch { /* already shown */ } };
  useLayoutEffect(() => { home.current = ref.current!.parentNode; const o = new MutationObserver(place); o.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] }); return () => o.disconnect(); }, []);
  // the notice must stay above an open dialog, so it lives in the top layer as well
  useLayoutEffect(() => { const d = ref.current; if (!d) return; place(); if (list.length) { try { d.hidePopover(); } catch { /* was closed */ } d.showPopover(); } else try { d.hidePopover(); } catch { /* was closed */ } }, [list]);
  return <div ref={ref} popover="manual" className="toasts" role="status" aria-live="polite">{list.map((n) => <div key={n.id} className={cx('toast', n.tone === 'error' && 'bad')}><span>{n.text}</span>{n.undo && <button type="button" onClick={undo}>Urungkan</button>}<IconBtn icon="close" label="Tutup pemberitahuan" size={16} onClick={() => dismiss(n.id)} /></div>)}</div>;
}
export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => <div className="empty"><p className="empty-t">{title}</p>{children && <p>{children}</p>}{action}</div>;

/** Number that counts to its new value so a change is noticed. */
export function Num({ v, f = num }: { v: number; f?: (n: number) => string }) {
  const [x, setX] = useState(v), from = useRef(v);
  useEffect(() => { const a = from.current, t0 = performance.now(); if (a === v) return; if (calm()) { from.current = v; setX(v); return; } let id = 0; const step = (t: number) => { const p = Math.min(1, (t - t0) / 620), e = 1 - (1 - p) ** 4, n = a + (v - a) * e; from.current = n; setX(p < 1 ? n : v); if (p < 1) id = requestAnimationFrame(step); else from.current = v; }; id = requestAnimationFrame(step); return () => cancelAnimationFrame(id); }, [v]);
  return <span className="nums">{f(Number.isInteger(v) ? Math.round(x) : Math.round(x * 10) / 10)}</span>;
}
/** The thick underline that slides to the active item. */
export function Tabs({ items, active, label, className }: { items: readonly (readonly [string, ReactNode])[]; active: string; label: string; className?: string }) {
  const { A } = use(LinkCtx), ref = useRef<HTMLElement>(null), [bar, setBar] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => { const el = ref.current!, fit = () => { const a = el.querySelector<HTMLElement>('[aria-current]'); if (a) { setBar({ x: a.offsetLeft, w: a.offsetWidth }); const l = a.offsetLeft - el.scrollLeft; if (l < 0 || l + a.offsetWidth > el.clientWidth) el.scrollTo({ left: a.offsetLeft - 24, behavior: calm() ? 'instant' : 'smooth' }); } else setBar(null); }; fit(); const o = new ResizeObserver(fit); o.observe(el); void document.fonts.ready.then(fit); return () => o.disconnect(); }, [active, items.length]);
  return <nav ref={ref} className={cx('tabs', className)} aria-label={label}>{items.map(([h, t]) => <A key={h} href={h} aria-current={h === active ? 'page' : undefined}>{t}</A>)}<i className="tabs-bar" style={bar ? { transform: `translateX(${bar.x}px) scaleX(${bar.w / 100})`, opacity: 1 } : { opacity: 0 }} /></nav>;
}
export const LinkCtx = createContext<{ A: (p: React.AnchorHTMLAttributes<HTMLAnchorElement>) => ReactNode }>({ A: (p) => <a {...p} /> });
/** Page title. The letters gain weight as they arrive, like on the portfolio. */
export const Title = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => <div className="title"><h1>{children}</h1>{sub && <p>{sub}</p>}</div>;
export const useNow = (every = 30_000) => { const [n, setN] = useState(() => new Date()); useEffect(() => { const t = setInterval(() => setN(new Date()), every); return () => clearInterval(t); }, [every]); return n; };
export const useMemoMap = <T extends { id: string }>(a: T[]) => useMemo(() => new Map(a.map((x) => [x.id, x])), [a]);
export function useMedia(q: string) { const [m, setM] = useState(() => matchMedia(q).matches); useEffect(() => { const x = matchMedia(q), f = () => setM(x.matches); f(); x.addEventListener('change', f); return () => x.removeEventListener('change', f); }, [q]); return m; }
export const download = (name: string, text: string, type = 'text/plain') => { const u = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
export const csv = (rows: (string | number | undefined)[][]) => '\ufeff' + rows.map((r) => r.map((c) => { let s = String(c ?? ''); if (/^[=+@\t\r]|^-(?![\d.]+$)/.test(s)) s = `'${s}`; return /[",\n;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; }).join(',')).join('\r\n');
/** Keeps the last value while a sheet closes, so its content does not vanish mid-way. */
export function useDraft<T extends object>(src: T | null): [T | null, (x: Partial<T>) => void] { const [v, setV] = useState(src), [last, setLast] = useState(src); if (src !== last) { setLast(src); if (src) setV(src); } return [v, (x) => setV((o) => ({ ...o!, ...x }))]; }
