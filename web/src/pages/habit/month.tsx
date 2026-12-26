import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { dec } from '../../../../shared/money.ts';
import { dayScore, filled, levelIndex, levelOf } from '../../../../shared/calc.ts';
import { addMonths, DAY_SHORT, fmtDate, monthDays, monthName, monthOf, today, weekday } from '../../../../shared/dates.ts';
import type { Cat, Day } from '../../../../shared/types.ts';
import { cx } from '../../lib/env.ts';
import { act, notify, set, useAll } from '../../lib/store.ts';
import { Btn, IconBtn, inkOn, useMedia } from '../../lib/ui.tsx';
import { carry, hh, shifted, useCodeTyping, useLevels, type Shift, type useCats } from './parts.tsx';

type Box = { d1: number; h1: number; d2: number; h2: number };
const norm = (b: Box) => ({ a: Math.min(b.d1, b.d2), z: Math.max(b.d1, b.d2), l: Math.min(b.h1, b.h2), r: Math.max(b.h1, b.h2) });
const HOURS = Array.from({ length: 24 }, (_, i) => i);
let clip: (string | null)[][] | null = null;

const Row = memo(function Row({ date, day, map, sel, now, open, score, lv, max }: { date: string; day?: Day; map: Map<string, Cat>; sel: string; now: boolean; open: boolean; score: number; lv: number; max: number }) {
  const [l, r, f, top, bot] = sel ? sel.split(',').map(Number) : [-1, -1, -1, 0, 0], c = day?.c ?? {}, wd = weekday(date), n = filled(day);
  return <tr className={cx(now && 'now', open && 'open', wd === 0 && 'sun')}><th scope="row"><button type="button" data-open={date} aria-label={`Buka ${fmtDate(date)}`}><b>{+date.slice(8)}</b> {DAY_SHORT[wd]}</button></th>
    {HOURS.map((h) => { const a = c[h * 2], b = c[h * 2 + 1], ca = a ? map.get(a) : undefined, cb = b ? map.get(b) : undefined, inSel = h >= l && h <= r; return <td key={h} data-c={`${date}/${h}`} tabIndex={h === f ? 0 : -1} className={cx(inSel && 'sel', inSel && h === l && 'sl', inSel && h === r && 'sr', inSel && !!top && 'st', inSel && !!bot && 'sb')} aria-label={`${fmtDate(date, 'short')} jam ${hh(h)}, ${ca?.name ?? 'kosong'}${a !== b ? ` lalu ${cb?.name ?? 'kosong'}` : ''}`} style={a === b ? (ca ? { background: ca.color, color: inkOn(ca.color) } : undefined) : { background: `linear-gradient(90deg,${ca?.color ?? 'var(--cell)'} 50%,${cb?.color ?? 'var(--cell)'} 50%)`, color: inkOn((ca ?? cb)?.color) }}>{a === b ? ca?.code : ''}</td>; })}
    <td className="ms" data-lv={n ? lv : undefined}>{n > 0 && <><i style={{ width: `${Math.max(0, Math.min(1, score / max)) * 100}%` }} /><span>{score}</span></>}</td></tr>;
});
export function Month({ date, onDate, brush, moving, half, cats }: { date: string; onDate: (d: string) => void; brush: Cat | null | undefined; moving?: boolean; half: boolean; cats: ReturnType<typeof useCats> }) {
  const [ym, setYm] = useState(monthOf(date)), days = useAll('day'), [levels] = useLevels(), dates = useMemo(() => monthDays(ym), [ym]), fine = useMedia('(pointer: fine) and (min-width: 48rem)'), [box, setBox] = useState<Box | null>(null), [live, setLive] = useState(false), [shift, setShift] = useState<Shift | null>(null), root = useRef<HTMLTableElement>(null);
  useEffect(() => { setYm(monthOf(date)); }, [date]); useEffect(() => setBox(null), [ym]);
  const byId = useMemo(() => { const m = new Map(days.map((d) => [d.id, d])); if (shift) { if (shift.from !== shift.date && !shift.copy) m.set(shift.from, { ...m.get(shift.from)!, c: shifted(m.get(shift.from), shift.src) }); m.set(shift.date, { ...(m.get(shift.date) ?? { id: shift.date }), c: shifted(m.get(shift.date), shift.dst) }); } return m; }, [days, shift]), scores = useMemo(() => dates.map((d) => dayScore(byId.get(d), cats.map)), [dates, byId, cats.map]), max = Math.max(60, ...scores), some = dates.some((d) => filled(byId.get(d)));
  const n = box ? norm(box) : null;
  const fill = useCallback((b: Box, id: string | null, name: string) => { const q = norm(b), ops = []; for (let d = q.a; d <= q.z; d++) { const c: Record<string, string | null> = {}; for (let h = q.l; h <= q.r; h++) { c[h * 2] = id; c[h * 2 + 1] = id; } ops.push(set('day', dates[d], { c: c as Record<string, string> })); } act(ops, `${name}, ${(q.z - q.a + 1) * (q.r - q.l + 1)} jam`); }, [dates]);
  const typing = useCodeTyping(cats.live, (c) => box && fill(box, c.id, c.name));
  const at = (e: PointerEvent) => { const v = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-c]')?.dataset.c; if (!v) return null; const [d, h] = v.split('/'), i = dates.indexOf(d); return i < 0 ? null : { d: i, h: +h }; };
  const focusTo = (b: Box) => { setBox(b); requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-c="${dates[b.d2]}/${b.h2}"]`)?.focus({ preventScroll: false })); };
  const keys = (e: KeyboardEvent) => {
    if (!box || !(e.target as HTMLElement).dataset.c) return; const mod = e.ctrlKey || e.metaKey, k = e.key;
    if (mod && k.toLowerCase() === 'c') { const q = norm(box); clip = []; for (let d = q.a; d <= q.z; d++) { const r: (string | null)[] = []; for (let h = q.l; h <= q.r; h++) r.push(byId.get(dates[d])?.c?.[h * 2] ?? null, byId.get(dates[d])?.c?.[h * 2 + 1] ?? null); clip.push(r); } notify('Jam disalin. Pilih kotak lain lalu tekan Ctrl V.'); e.preventDefault(); return; }
    if (mod && k.toLowerCase() === 'v' && clip) { const q = norm(box), ops = clip.flatMap((r, i) => { const d = dates[q.a + i]; if (!d) return []; const c: Record<string, string | null> = {}; r.forEach((x, j) => { if (q.l * 2 + j < 48) c[q.l * 2 + j] = x; }); return [set('day', d, { c: c as Record<string, string> })]; }); act(ops, 'Jam ditempel'); e.preventDefault(); return; }
    if (typing.key(e)) return;
    const s: Record<string, [number, number]> = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] };
    if (s[k]) { const d = Math.max(0, Math.min(dates.length - 1, box.d2 + s[k][0])), h = Math.max(0, Math.min(23, box.h2 + s[k][1])); focusTo(e.shiftKey ? { ...box, d2: d, h2: h } : { d1: d, d2: d, h1: h, h2: h }); e.preventDefault(); }
    else if (k === 'Delete' || k === 'Backspace') { fill(box, null, 'Dikosongkan'); e.preventDefault(); } else if ((k === 'Enter' || k === ' ') && brush !== undefined) { fill(box, brush?.id ?? null, brush?.name ?? 'Dikosongkan'); e.preventDefault(); } else if (k === 'Escape') setBox(null);
  };
  return <section className="sec" aria-labelledby="bulan"><div className="sec-h"><div><h2 id="bulan">{monthName(ym)}</h2><p>{fine && moving ? 'Tarik kegiatan ke jam atau hari lain. Tahan Alt untuk menyalin.' : fine ? 'Seret kotak untuk mengisi dengan kegiatan yang dipilih, atau pilih lalu ketik kodenya.' : 'Ketuk satu hari untuk membukanya di atas.'}</p></div><span className="nav2"><IconBtn icon="left" label="Bulan sebelumnya" onClick={() => setYm(addMonths(ym, -1))} /><IconBtn icon="right" label="Bulan berikutnya" onClick={() => setYm(addMonths(ym, 1))} /></span>{ym !== monthOf(today()) && <Btn onClick={() => setYm(monthOf(today()))}>Bulan ini</Btn>}</div>
    <div className="mgrid"><table ref={root} data-keys="1" onKeyDown={keys} className={cx(live && 'busy', moving && fine && 'mover')}
      onClick={(e) => { const t = e.target as HTMLElement, o = t.closest<HTMLElement>('[data-open]')?.dataset.open ?? (fine ? undefined : t.closest('tr')?.querySelector<HTMLElement>('[data-open]')?.dataset.open); if (o) onDate(o); }}
      onPointerDown={fine ? (e) => { const p = at(e); if (!p || e.button) return; if (moving) { setBox(null); const sure = new Map(days.map((d) => [d.id, d])), c = sure.get(dates[p.d])?.c, s = p.h * 2; carry(e, { date: dates[p.d], slot: c?.[s] ? s : s + 1, half, cats: cats.map, day: (d) => sure.get(d), show: setShift, cell: (d, h) => root.current?.querySelector<HTMLElement>(`[data-c="${d}/${h}"]`) ?? null, at: (x, y) => { const v = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-c]')?.dataset.c; if (!v) return null; const [d, h] = v.split('/'); return { date: d, slot: +h * 2 }; } }); return; } setBox(e.shiftKey && box ? { ...box, d2: p.d, h2: p.h } : { d1: p.d, d2: p.d, h1: p.h, h2: p.h }); setLive(true); } : undefined}
      onPointerMove={fine ? (e) => { if (!live || !box) return; const p = at(e); if (p && (p.d !== box.d2 || p.h !== box.h2)) setBox({ ...box, d2: p.d, h2: p.h }); } : undefined}
      onPointerUp={fine ? () => { if (!live || !box) return; setLive(false); const one = box.d1 === box.d2 && box.h1 === box.h2, was = byId.get(dates[box.d1])?.c?.[box.h1 * 2]; if (brush !== undefined) fill(box, one && brush && was === brush.id ? null : brush?.id ?? null, one && was === brush?.id ? 'Dikosongkan' : brush?.name ?? 'Dikosongkan'); } : undefined} onPointerLeave={() => setLive(false)}>
      <thead><tr><th scope="col"><span className="sr">Tanggal</span></th>{HOURS.map((h) => <th key={h} scope="col">{hh(h)}</th>)}<th scope="col">Skor</th></tr></thead>
      <tbody>{dates.map((d, i) => <Row key={d} date={d} day={byId.get(d)} map={cats.map} now={d === today()} open={d === date} score={scores[i]} lv={levelIndex(scores[i], levels)} max={max} sel={n && i >= n.a && i <= n.z ? `${n.l},${n.r},${box!.d2 === i ? box!.h2 : -1},${+(i === n.a)},${+(i === n.z)}` : !box && i === 0 ? '-1,-1,0,0,0' : ''} />)}</tbody></table></div>
    {typing.shown && <span className="typing fixed">{typing.shown}</span>}
    {some ? <p className="muted small mfoot">Rata-rata bulan ini {(() => { const f = scores.filter((_, i) => filled(byId.get(dates[i])) >= 12), a = f.length ? Math.round((f.reduce((x, y) => x + y, 0) / f.length) * 10) / 10 : 0; return f.length ? `${dec(a)}, ${levelOf(a, levels).label.toLowerCase()}, dari ${f.length} hari yang terisi separuh lebih` : 'belum bisa dihitung, isi minimal setengah hari dulu'; })()}.</p> : <p className="muted mfoot">{monthName(ym)} belum ada isinya.</p>}</section>;
}
