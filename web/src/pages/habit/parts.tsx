import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { dec } from '../../../../shared/money.ts';
import { DEFAULT_LEVELS, SLOTS, type Level } from '../../../../shared/calc.ts';
import { addDays, nowMin, today, weekday } from '../../../../shared/dates.ts';
import { moveHours, runAt } from '../../../../shared/slots.ts';
import type { Cat, Day } from '../../../../shared/types.ts';
import { drag as pull, landed, lift, type Lift } from '../../lib/drag.ts';
import { cx, plainly } from '../../lib/env.ts';
import { Icon } from '../../lib/icons.tsx';
import { act, all, set, useAll, useSetting } from '../../lib/store.ts';
import { inkOn, useNow } from '../../lib/ui.tsx';

export const GROUPS = [['fokus', 'Fokus'], ['rawat', 'Rawat diri'], ['santai', 'Santai'], ['jalan', 'Jalan dan lainnya']] as const;
export const GROUP_NAMES = GROUPS.map((g) => g[1]);
export const groupIndex = (c?: Cat) => Math.max(0, GROUPS.findIndex((g) => g[0] === (c?.group ?? 'jalan')));
export const useCats = () => { const list = useAll('cat'); return useMemo(() => ({ list, live: list.filter((c) => !c.off), map: new Map(list.map((c) => [c.id, c])) }), [list]); };
export const useLevels = () => useSetting<Level[]>('levels', DEFAULT_LEVELS);
export const hh = (h: number) => String(h).padStart(2, '0');
/** Writes slots of one day. null clears a slot. */
export const paint = (date: string, slots: Record<string, string | null>, label: string) => act([set('day', date, { c: slots as Record<string, string> })], label);

/** The category used most at each hour of this weekday in the last eight weeks. Fills only empty, past hours. */
export function fromHabit(date: string, days: Day[]) {
  const wd = weekday(date), from = addDays(date, -56), day = days.find((d) => d.id === date), out: Record<string, string> = {}, last = date === today() ? Math.floor(nowMin() / 30) : date > today() ? 0 : SLOTS;
  const pool = days.filter((d) => d.id >= from && d.id < date && d.c), same = pool.filter((d) => weekday(d.id) === wd);
  for (let s = 0; s < last; s++) {
    if (day?.c?.[s]) continue; const n = new Map<string, number>(); for (const d of same.length >= 2 ? same : pool) { const c = d.c?.[s]; if (c) n.set(c, (n.get(c) ?? 0) + 1); }
    const [best] = [...n].sort((a, b) => b[1] - a[1]); if (best && best[1] >= 2) out[s] = best[0];
  }
  return out;
}
/** Types a category by its code: "s" waits a moment because "st" may follow. */
export function useCodeTyping(cats: Cat[], done: (c: Cat) => void) {
  const buf = useRef(''), t = useRef(0), [shown, setShown] = useState('');
  const end = () => { const c = cats.find((x) => x.code.toLowerCase() === buf.current); buf.current = ''; setShown(''); if (c) done(c); };
  const key = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (/^[a-z]$/i.test(e.key)) { const next = buf.current + e.key.toLowerCase(), fits = cats.filter((c) => c.code.toLowerCase().startsWith(next)); if (!fits.length) { buf.current = ''; setShown(''); return true; } buf.current = next; setShown(next.toUpperCase()); clearTimeout(t.current); if (fits.length === 1 && fits[0].code.toLowerCase() === next) end(); else t.current = window.setTimeout(end, 650); e.preventDefault(); return true; }
    if (e.key === 'Enter' && buf.current) { clearTimeout(t.current); end(); e.preventDefault(); return true; }
    return false;
  };
  useEffect(() => () => clearTimeout(t.current), []); return { key, shown };
}

export type Shift = { from: string; date: string; at: number; len: number; src: Record<string, string | null>; dst: Record<string, string | null>; copy: boolean };
export const shifted = (day: Day | undefined, p: Record<string, string | null>) => Object.fromEntries(Object.entries({ ...day?.c, ...p }).filter(([, v]) => v)) as Record<string, string>;
const span2 = (at: number) => `${hh(Math.floor(at / 2) % 24)}${at % 2 ? '.30' : ''}`;
/** Picks up a stretch of hours and puts it somewhere else. What stood there takes the place that came free. */
export function carry(e: PointerEvent<HTMLElement>, o: { date: string; slot: number; half: boolean; day: (d: string) => Day | undefined; cats: Map<string, Cat>; at: (x: number, y: number) => { date: string; slot: number } | null; cell: (date: string, h: number) => HTMLElement | null; show: (s: Shift | null) => void }) {
  const run = runAt(o.day(o.date)?.c, o.slot), cat = run && o.cats.get(run.cat); if (!run || !cat) return false; const off = o.half ? o.slot - run.from : (Math.floor(o.slot / 2) - Math.floor(run.from / 2)) * 2; let ghost: Lift | null = null, now: Shift | null = null, copy = e.altKey;
  const aim = (x: number, y: number) => { const t = o.at(x, y); if (!t) return null; const at = Math.max(0, Math.min(48 - run.len, t.slot - off + (o.half ? 0 : run.from % 2))), same = t.date === o.date; return { from: o.date, date: t.date, at, len: run.len, copy, ...moveHours(o.day(o.date)?.c, o.day(t.date)?.c, { from: run.from, len: run.len, to: at, same, copy }) }; };
  pull(e, { now: true, start: () => { copy = e.altKey; ghost = lift(chip(cat, dec(`${run.len / 2} jam`)), e.clientX, e.clientY, { box: new DOMRect(e.clientX - 46, e.clientY - 22, 92, 44) }); }, move: (x, y) => { ghost?.to(x, y); const n = aim(x, y); if (n?.date !== now?.date || n?.at !== now?.at) { now = n; o.show(n); } },
    end: (ok) => { const n = now, moved = ok && n && (n.date !== n.from || n.at !== run.from); plainly(() => { o.show(null); if (moved) act([...(n.date !== n.from && !n.copy ? [set('day', n.from, { c: n.src as Record<string, string> })] : []), set('day', n.date, { c: n.dst as Record<string, string> })], `${cat.name} ${n.copy ? 'disalin' : 'pindah'} ke jam ${span2(n.at)} sampai ${span2(n.at + n.len)}${n.date === n.from ? '' : `, ${+n.date.slice(8)}/${+n.date.slice(5, 7)}`}`); }); const el = o.cell(moved ? n.date : o.date, Math.floor((moved ? n.at : run.from) / 2)); ghost?.land(el?.getBoundingClientRect() ?? null); if (moved) landed(el, 160); } });
  return true;
}
export const chip = (c: Cat, text: string) => { const el = document.createElement('span'), b = document.createElement('b'); el.className = 'hchip'; b.textContent = c.code; el.append(b, text); el.style.background = c.color; el.style.color = inkOn(c.color); return el; };

/** The day as one thick line of 24 hours. It breaks into two or four rows on narrow screens. */
export function HourLine({ date, day, brush, half, moving, ghost, cats }: { date: string; day?: Day; brush: Cat | null | undefined; half: boolean; moving?: boolean; ghost?: Record<string, string>; cats: ReturnType<typeof useCats> }) {
  const [drag, setDrag] = useState<{ a: number; b: number; off: boolean } | null>(null), [shift, setShift] = useState<Shift | null>(null), [focus, setFocus] = useState(8), root = useRef<HTMLDivElement>(null), now = useNow(), isToday = date === today(), nowH = now.getHours(), c = shift ? shifted(day, shift.dst) : day?.c ?? {};
  const slotAt = (e: PointerEvent) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-h]'); if (!el || !root.current?.contains(el)) return null; const h = +el.dataset.h!, r = el.getBoundingClientRect(); return half ? h * 2 + (e.clientX > r.x + r.width / 2 ? 1 : 0) : h * 2; };
  const span = (a: number, b: number) => { const lo = Math.min(a, b), hi = Math.max(a, b) + (half ? 1 : 2); return [lo, hi]; };
  const commit = (a: number, b: number, off: boolean, by = brush) => { const [lo, hi] = span(a, b), v: Record<string, string | null> = {}; for (let s = lo; s < hi; s++) v[s] = off || !by ? null : by.id; const n = (hi - lo) / 2; paint(date, v, off || !by ? `${n} jam dikosongkan` : `${by.name} ${n} jam`); };
  const typing = useCodeTyping(cats.live, (k) => { commit(focus * 2, focus * 2 + (half ? 1 : 0), false, k); move(focus + 1); });
  const move = (h: number) => { const n = Math.max(0, Math.min(23, h)); setFocus(n); root.current?.querySelector<HTMLElement>(`[data-h="${n}"]`)?.focus(); };
  const rowSize = () => { const l = [...root.current!.querySelectorAll<HTMLElement>('[data-h]')], y = l[0].offsetTop; return Math.max(1, l.filter((x) => x.offsetTop === y).length); };
  /** Moves the stretch under the cursor with the keyboard. */
  const nudge = (by: number) => { const r = runAt(day?.c, focus * 2) ?? runAt(day?.c, focus * 2 + 1); if (!r) return; const to = Math.max(0, Math.min(48 - r.len, r.from + by * (half ? 1 : 2))); if (to === r.from) return; paint(date, moveHours(day?.c, day?.c, { from: r.from, len: r.len, to, same: true }).dst, `${cats.map.get(r.cat)?.name ?? 'Kegiatan'} pindah ke jam ${span2(to)}`); move(focus + (half ? 0 : by)); };
  const [lo, hi] = drag ? span(drag.a, drag.b) : [-1, -1];
  return <div className="hline-w"><div ref={root} className={cx('hline', (drag || shift) && 'busy', moving && 'mover')} role="group" aria-label="24 jam hari ini, pilih kegiatan lalu usap jamnya" data-keys="1"
    onPointerDown={(e) => { if (e.button) return; const s = slotAt(e); if (s === null) return; if (moving) { const at = c[s] ? s : c[s ^ 1] ? s ^ 1 : s; carry(e, { date, slot: at, half, cats: cats.map, day: () => day, show: setShift, cell: (_, h) => root.current?.querySelector<HTMLElement>(`[data-h="${h}"] .hc-b`) ?? null, at: (x, y) => { const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-h]'); if (!el || !root.current?.contains(el)) return null; const r = el.getBoundingClientRect(); return { date, slot: +el.dataset.h! * 2 + (half && x > r.x + r.width / 2 ? 1 : 0) }; } }); return; } if (brush === undefined) return; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); const same = brush !== null && c[s] === brush.id && (half || c[s + 1] === brush.id); setDrag({ a: s, b: s, off: same }); }}
    onPointerMove={(e) => { if (!drag) return; const s = slotAt(e); if (s !== null && s !== drag.b) setDrag({ ...drag, b: s, off: drag.off && s === drag.a }); }} onPointerUp={() => { if (drag) { commit(drag.a, drag.b, drag.off); setDrag(null); } }} onPointerCancel={() => setDrag(null)}
    onKeyDown={(e) => { if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); nudge(e.key === 'ArrowLeft' ? -1 : 1); return; } if (typing.key(e)) return; const k = e.key, r = rowSize(); if (k === 'ArrowRight') move(focus + 1); else if (k === 'ArrowLeft') move(focus - 1); else if (k === 'ArrowDown') move(focus + r); else if (k === 'ArrowUp') move(focus - r); else if (k === 'Home') move(0); else if (k === 'End') move(23); else if (k === 'Delete' || k === 'Backspace') commit(focus * 2, focus * 2, true); else if ((k === 'Enter' || k === ' ') && brush !== undefined) commit(focus * 2, focus * 2, brush !== null && c[focus * 2] === brush.id); else return; e.preventDefault(); }}>
    {Array.from({ length: 24 }, (_, h) => {
      const part = [0, 1].map((n) => { const s = h * 2 + n, on = drag && s >= lo && s < hi, id = on ? (drag.off || !brush ? undefined : brush.id) : ghost?.[s] ?? c[s]; return { cat: id ? cats.map.get(id) : undefined, g: !!(on || ghost?.[s] || (shift && s >= shift.at && s < shift.at + shift.len)) }; });
      const [a, b] = part, same = a.cat?.id === b.cat?.id, say = same ? a.cat?.name ?? 'kosong' : `${a.cat?.name ?? 'kosong'} lalu ${b.cat?.name ?? 'kosong'}`;
      return <button key={h} type="button" data-h={h} tabIndex={h === focus ? 0 : -1} onFocus={() => setFocus(h)} aria-label={`Jam ${hh(h)}, ${say}`} className={cx('hc', isToday && h > nowH && 'later', part.some((p) => p.g) && 'ghost')} style={{ '--h': h } as CSSProperties}>
        <small>{hh(h)}</small><span className="hc-b">{same ? <i key={a.cat?.id ?? '-'} style={a.cat && { background: a.cat.color, color: inkOn(a.cat.color) }}>{a.cat?.code}</i> : part.map((p, n) => <i key={`${n}${p.cat?.id ?? '-'}`} style={p.cat && { background: p.cat.color, color: inkOn(p.cat.color) }}>{p.cat?.code}</i>)}</span>
        {isToday && h === nowH && <em style={{ left: `${(now.getMinutes() / 60) * 100}%` }} aria-hidden="true" />}</button>;
    })}</div>{typing.shown && <span className="typing" aria-hidden="true">{typing.shown}</span>}</div>;
}
export function Brushes({ cats, brush, moving, onPick, onMove, onCarry }: { cats: Cat[]; brush: Cat | null | undefined; moving: boolean; onPick: (c: Cat | null) => void; onMove: () => void; onCarry: (e: PointerEvent<HTMLElement>, c: Cat) => void }) {
  return <div className="brushes" role="radiogroup" aria-label="Kegiatan untuk mengisi jam"><button type="button" role="radio" aria-checked={moving} onClick={onMove}><b className="era"><Icon n="grip" size={17} /></b>Geser jam</button>{cats.map((c) => <button key={c.id} type="button" role="radio" aria-checked={brush?.id === c.id} onClick={() => onPick(c)} onPointerDown={(e) => onCarry(e, c)}><b style={{ background: c.color, color: inkOn(c.color) }}>{c.code}</b>{c.name}</button>)}<button type="button" role="radio" aria-checked={brush === null} onClick={() => onPick(null)}><b className="era">0</b>Kosongkan</button></div>;
}
export const catHours = (id: string) => all('day').reduce((n, d) => n + Object.values(d.c ?? {}).filter((x) => x === id).length / 2, 0);
