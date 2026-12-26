// Small SVG charts. One axis each, a question as the title, pointer and arrow keys for reading, and a table behind every chart.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { calm, cx } from './env.ts';

export const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)'];
export function useWidth() { const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(0); useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width))); o.observe(ref.current!); return () => o.disconnect(); }, []); return [ref, w] as const; }
function useSeen() { const ref = useRef<HTMLElement>(null), [seen, set] = useState(calm()); useEffect(() => { if (seen) return; const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set(true); o.disconnect(); } }, { threshold: 0.15 }); o.observe(ref.current!); return () => o.disconnect(); }, [seen]); return [ref, seen] as const; }
export function useCursor(n: number, toIndex: (x: number) => number) {
  const [at, setAt] = useState<number | null>(null), clamp = (i: number) => Math.max(0, Math.min(n - 1, i));
  return { at: at !== null && at < n ? at : null, setAt, on: { tabIndex: 0, role: 'application', 'aria-roledescription': 'grafik, pakai panah kiri dan kanan untuk membaca nilai',
    onPointerMove: (e: PointerEvent<Element>) => setAt(clamp(toIndex(e.clientX - e.currentTarget.getBoundingClientRect().left))), onPointerDown: (e: PointerEvent<Element>) => setAt(clamp(toIndex(e.clientX - e.currentTarget.getBoundingClientRect().left))), onPointerLeave: (e: PointerEvent) => { if (e.pointerType === 'mouse') setAt(null); }, onBlur: () => setAt(null),
    onKeyDown: (e: KeyboardEvent) => { const s = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (s) { e.preventDefault(); setAt((a) => clamp(a === null ? (s > 0 ? 0 : n - 1) : a + s)); } if (e.key === 'Escape') setAt(null); } } };
}
/** Round steps so the axis reads 0, 20, 40 and not 0, 17, 34. */
export function ticks(min: number, max: number, n = 4) { const raw = (max - min || 1) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw)!, out: number[] = []; for (let v = Math.ceil(min / s - 1e-9) * s; v <= max + s * 1e-6; v += s) out.push(Math.abs(v) < 1e-9 ? 0 : +v.toFixed(6)); return out; }
export type TableData = { head: string[]; rows: (string | number)[][] };
export function Chart({ title, note, legend, table, children, className }: { title: string; note?: ReactNode; legend?: { name: string; color: string; line?: boolean; hatch?: boolean }[]; table?: () => TableData; children: ReactNode; className?: string }) {
  const [tab, setTab] = useState(false), id = useId(), [ref, seen] = useSeen(), t = tab && table ? table() : null;
  return <figure ref={ref} className={cx('chart', seen && 'seen', className)} aria-labelledby={id}><figcaption><h3 id={id}>{title}</h3>{note && <p>{note}</p>}</figcaption>
    {legend && !t && <ul className="legend">{legend.map((l) => <li key={l.name}><i className={cx(l.line && 'l', l.hatch && 'hatch')} style={{ ['--lc' as string]: l.color }} />{l.name}</li>)}</ul>}
    {t ? <div className="scroll-x tbl" tabIndex={0} role="region" aria-label={`Tabel: ${title}`}><table><thead><tr>{t.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{t.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j}>{c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}</tbody></table></div> : children}
    {table && <button type="button" className="chart-t" onClick={() => setTab(!tab)}>{tab ? 'Lihat grafik' : 'Lihat tabel'}</button>}</figure>;
}
export const Tip = ({ x, w, children }: { x: number; w: number; children: ReactNode }) => <div className="tip" style={{ left: Math.max(4, Math.min(w - 4, x)), transform: `translateX(${x < w * 0.25 ? '0' : x > w * 0.75 ? '-100%' : '-50%'})` } as CSSProperties}>{children}</div>;
export const spaced = (n: number, w: number, min = 56) => Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / min))));

export type Series = { name: string; color: string; values: (number | null)[]; thin?: boolean; dash?: boolean };
export function Line({ labels, tips, series, f = String, h = 220, zero, guides, area, marks }: { labels: string[]; tips?: string[]; series: Series[]; f?: (n: number) => string; h?: number; zero?: boolean; guides?: { v: number; label: string }[]; area?: boolean; marks?: Map<number, string> }) {
  const [ref, w] = useWidth(), L = 44, R = 10, T = 12, B = 26, n = labels.length, iw = Math.max(1, w - L - R), ih = h - T - B;
  const vals = series.flatMap((s) => s.values).filter((v): v is number => v !== null), lo = Math.min(zero ? 0 : Infinity, ...vals, ...(guides ?? []).map((g) => g.v)), hi = Math.max(...vals, ...(guides ?? []).map((g) => g.v)), tk = ticks(lo, hi === lo ? lo + 1 : hi), a = Math.min(lo, tk[0] ?? lo), z = Math.max(hi, tk.at(-1) ?? hi);
  const X = (i: number) => L + (n < 2 ? iw / 2 : (i / (n - 1)) * iw), Y = (v: number) => T + ih - ((v - a) / (z - a || 1)) * ih, cur = useCursor(n, (x) => Math.round(((x - L) / iw) * (n - 1)));
  const path = (vs: (number | null)[]) => { let d = '', pen = false; vs.forEach((v, i) => { if (v === null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; }); return d; }, step = spaced(n, iw);
  return <div ref={ref} className="plot" style={{ height: h }}>{w > 0 && vals.length > 0 && <><svg width={w} height={h} {...cur.on} aria-label={`${series.map((s) => s.name).join(' dan ')}, ${n} titik`}>
    {tk.map((t) => <g key={t}><line className="gl" x1={L} x2={w - R} y1={Y(t)} y2={Y(t)} /><text className="ax" x={L - 8} y={Y(t) + 4} textAnchor="end">{f(t)}</text></g>)}
    {guides?.map((g) => <g key={g.v}><line className="guide" x1={L} x2={w - R} y1={Y(g.v)} y2={Y(g.v)} /><text className="ax gt" x={w - R} y={Y(g.v) - 5} textAnchor="end">{g.label}</text></g>)}
    {labels.map((l, i) => (i % step === 0 && (n - 1 - i >= step * 0.6 || i === n - 1) ? <text key={i} className="ax" x={X(i)} y={h - 6} textAnchor={i === n - 1 ? 'end' : 'middle'}>{l}</text> : null))}
    {area && <path className="under" style={{ fill: series[0].color }} d={`${path(series[0].values)}L${X(n - 1)} ${Y(Math.max(a, 0))}L${X(0)} ${Y(Math.max(a, 0))}Z`} />}
    {series.map((s) => <path key={s.name} className={cx('ln', s.thin && 'thin', s.dash && 'dash')} style={{ stroke: s.color }} pathLength={s.dash ? undefined : 1} d={path(s.values)} />)}
    {marks && [...marks.keys()].map((i) => { const v = series[0].values[i]; return v === null || v === undefined ? null : <circle key={i} className="mk" cx={X(i)} cy={Y(v)} r={4.5} style={{ fill: series[0].color }} />; })}
    {cur.at !== null && <><line className="cross" x1={X(cur.at)} x2={X(cur.at)} y1={T} y2={T + ih} />{series.map((s) => { const v = s.values[cur.at!]; return v === null ? null : <circle key={s.name} className="mk" cx={X(cur.at!)} cy={Y(v)} r={5} style={{ fill: s.color }} />; })}</>}
  </svg>{cur.at !== null && <Tip x={X(cur.at)} w={w}><b>{(tips ?? labels)[cur.at]}</b>{series.map((s) => { const v = s.values[cur.at!]; return <span key={s.name}><i style={{ background: s.color }} />{s.name} <em>{v === null ? 'kosong' : f(v)}</em></span>; })}{marks?.get(cur.at) && <span>{marks.get(cur.at)}</span>}</Tip>}</>}</div>;
}
export type StackRow = { label: string; tip?: string; parts: number[] };
export function Stack({ rows, names, colors = COLORS, f = String, h = 240, max, onPick }: { rows: StackRow[]; names: string[]; colors?: string[]; f?: (n: number) => string; h?: number; max?: number; onPick?: (i: number) => void }) {
  const [ref, w] = useWidth(), L = 44, R = 6, T = 10, B = 26, n = rows.length, iw = Math.max(1, w - L - R), ih = h - T - B, top = max ?? Math.max(1, ...rows.map((r) => r.parts.reduce((a, b) => a + b, 0))), tk = ticks(0, top), z = max ?? Math.max(top, tk.at(-1)!), slot = iw / n, bw = Math.max(2, Math.min(34, slot * 0.72));
  const Y = (v: number) => T + ih - (v / z) * ih, cur = useCursor(n, (x) => Math.floor((x - L) / slot)), step = spaced(n, iw, 48);
  return <div ref={ref} className="plot" style={{ height: h }}>{w > 0 && <><svg width={w} height={h} {...cur.on} aria-label={`${names.join(', ')}, ${n} batang`} onClick={() => cur.at !== null && onPick?.(cur.at)} style={onPick ? { cursor: 'pointer' } : undefined}>
    {tk.map((t) => <g key={t}><line className="gl" x1={L} x2={w - R} y1={Y(t)} y2={Y(t)} /><text className="ax" x={L - 8} y={Y(t) + 4} textAnchor="end">{f(t)}</text></g>)}
    {cur.at !== null && <rect className="hl" x={L + cur.at * slot} y={T} width={slot} height={ih} />}
    {rows.map((r, i) => { let y = 0; const x = L + i * slot + (slot - bw) / 2, last = r.parts.findLastIndex((p) => p > 0); return <g key={i} className="bar" style={{ transformOrigin: `0 ${T + ih}px`, animationDelay: `${Math.min(400, i * (400 / n))}ms` }}>{r.parts.map((p, j) => { if (p <= 0) return null; const y1 = Y(y), y0 = Y(y + p); y += p; const hh = Math.max(1, y1 - y0 - (j === last ? 0 : 2)), rr = j === last ? Math.min(4, bw / 2, hh) : 0; return <path key={j} style={{ fill: colors[j] }} d={`M${x} ${y0 + hh}V${y0 + rr}Q${x} ${y0} ${x + rr} ${y0}H${x + bw - rr}Q${x + bw} ${y0} ${x + bw} ${y0 + rr}V${y0 + hh}Z`} />; })}{i % step === 0 && <text className="ax" x={x + bw / 2} y={h - 6} textAnchor="middle">{r.label}</text>}</g>; })}
  </svg>{cur.at !== null && <Tip x={L + (cur.at + 0.5) * slot} w={w}><b>{rows[cur.at].tip ?? rows[cur.at].label}</b>{names.map((s, j) => (rows[cur.at!].parts[j] > 0 ? <span key={s}><i style={{ background: colors[j] }} />{s} <em>{f(rows[cur.at!].parts[j])}</em></span> : null))}{names.length > 1 && <span>Total <em>{f(rows[cur.at].parts.reduce((a, b) => a + b, 0))}</em></span>}</Tip>}</>}</div>;
}
/** What usually happens at each hour: shares of the day, stacked, midnight to midnight. */
export function Stream({ shares, names, colors = COLORS, h = 260 }: { shares: number[][]; names: string[]; colors?: string[]; h?: number }) {
  const [ref, w] = useWidth(), L = 44, R = 8, T = 10, B = 26, n = shares.length, iw = Math.max(1, w - L - R), ih = h - T - B, X = (i: number) => L + (i / n) * iw, Y = (v: number) => T + ih - v * ih, cur = useCursor(n, (x) => Math.floor(((x - L) / iw) * n));
  const areas = useMemo(() => { const base = shares.map(() => 0); return names.map((_, j) => { const lo = [...base]; shares.forEach((s, i) => { base[i] += s[j]; }); return [lo, [...base]] as [number[], number[]]; }); }, [shares, names]);
  // step edges, softened: every hour keeps its own width so nothing is invented between hours
  const edge = (v: readonly number[], back: boolean) => { const k = Math.min(9, iw / n / 2.4), p: string[] = []; const at = back ? [...v.keys()].reverse() : [...v.keys()]; at.forEach((i, m) => { const a = back ? X(i + 1) : X(i), b = back ? X(i) : X(i + 1), y = Y(v[i]), s = back ? -k : k; p.push(m ? `L${a + s} ${y}` : `${back ? 'L' : 'M'}${a} ${y}`, `L${m < v.length - 1 ? b - s : b} ${y}`); }); return p.join(''); };
  return <div ref={ref} className="plot" style={{ height: h }}>{w > 0 && <><svg width={w} height={h} {...cur.on} aria-label={`Pembagian ${names.join(', ')} per jam`}>
    {[0, 0.25, 0.5, 0.75, 1].map((t) => <text key={t} className="ax" x={L - 8} y={Y(t) + 4} textAnchor="end">{t * 100}%</text>)}
    {areas.map(([lo, hi], j) => <path key={names[j]} className="st" style={{ fill: colors[j], transitionDelay: `${j * 70}ms` }} d={`${edge(hi, false)}${edge(lo, true)}Z`} />)}
    {shares.map((_, i) => (i % (w < 520 ? 24 : 12) === 0 && n === 48) || (n === 24 && i % (w < 520 ? 6 : 3) === 0) ? <text key={i} className="ax" x={X(i)} y={h - 6} textAnchor={i ? 'middle' : 'start'}>{String(n === 48 ? i / 2 : i).padStart(2, '0')}</text> : null)}<text className="ax" x={w - R} y={h - 6} textAnchor="end">24</text>
    {cur.at !== null && <rect className="cur" x={X(cur.at)} y={T} width={iw / n} height={ih} />}
  </svg>{cur.at !== null && <Tip x={X(cur.at + 0.5)} w={w}><b>Jam {String(cur.at).padStart(2, '0')}.00</b>{names.map((s, j) => <span key={s}><i style={{ background: colors[j] }} />{s} <em>{Math.round(shares[cur.at!][j] * 100)}%</em></span>).reverse()}<span>Tidak diisi <em>{Math.max(0, 100 - names.reduce((a, _, j) => a + Math.round(shares[cur.at!][j] * 100), 0))}%</em></span></Tip>}</>}</div>;
}
export type BarRow = { id: string; name: ReactNode; v: number; text: string; color?: string; note?: string; mark?: number; onClick?: () => void };
/** Horizontal bars in plain HTML. `mark` draws a thin line, for a target or for the period before. */
export const Bars = ({ rows, max }: { rows: BarRow[]; max?: number }) => { const m = max ?? Math.max(1, ...rows.map((r) => Math.max(r.v, r.mark ?? 0))); return <ul className="bars">{rows.map((r, i) => { const inner = <><span className="bars-n">{r.name}</span><span className="bars-t"><i style={{ width: `${(Math.max(0, r.v) / m) * 100}%`, background: r.color ?? 'var(--c1)', animationDelay: `${Math.min(360, i * 36)}ms` }} />{r.mark !== undefined && <b style={{ left: `${Math.min(100, (r.mark / m) * 100)}%` }} />}</span><span className="bars-v nums">{r.text}{r.note && <small>{r.note}</small>}</span></>; return <li key={r.id}>{r.onClick ? <button type="button" onClick={r.onClick}>{inner}</button> : <div>{inner}</div>}</li>; })}</ul>; };
