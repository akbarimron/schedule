// Week schedule helpers: lanes for overlapping blocks, free time, automatic planning and calendar export.
import { addDays, nowMin, today } from './dates.ts';
import type { Block, Task } from './types.ts';

export type Placed = Block & { lane: number; lanes: number };
/** Blocks that overlap share the width of the column. `from` is the first hour shown; earlier hours belong to the end of the day before. */
export function lanes(blocks: Block[]): Placed[] {
  const list = blocks.filter((b) => b.start !== undefined).sort((a, b) => a.start! - b.start! || (b.dur ?? 60) - (a.dur ?? 60)), out: Placed[] = []; let group: Placed[] = [], end = -1;
  const close = () => { const n = Math.max(0, ...group.map((g) => g.lane)) + 1; for (const g of group) g.lanes = n; out.push(...group); group = []; };
  for (const b of list) {
    if (b.start! >= end && group.length) close();
    const used = new Set(group.filter((g) => g.start! + (g.dur ?? 60) > b.start!).map((g) => g.lane)); let lane = 0; while (used.has(lane)) lane++;
    group.push({ ...b, lane, lanes: 1 }); end = Math.max(end, b.start! + (b.dur ?? 60));
  }
  if (group.length) close(); return out;
}
/** Free stretches of a day in minutes, with a pause around existing blocks. */
export function freeTime(blocks: Pick<Block, 'date' | 'start' | 'dur' | 'arc'>[], date: string, from: number, to: number, gap = 15): [number, number][] {
  const busy = blocks.filter((b) => b.date === date && b.start !== undefined && !b.arc).map((b) => [b.start! - gap, b.start! + (b.dur ?? 60) + gap] as const).sort((a, b) => a[0] - b[0]), out: [number, number][] = []; let at = from;
  for (const [a, z] of busy) { if (a > at) out.push([at, Math.min(a, to)]); at = Math.max(at, z); if (at >= to) break; }
  if (at < to) out.push([at, to]); return out.filter(([a, z]) => z - a >= 15);
}
const up15 = (m: number) => Math.ceil(m / 15) * 15;
export type PlanItem = { task: Task; date: string; start: number; dur: number };
/** Puts open tasks into free time: nearest deadline first, no block longer than two hours, no day overloaded. */
export function autoPlan(tasks: Task[], blocks: Block[], o: { from: string; days: number; day?: string; now?: number; start?: number; end?: number; most?: number }): { items: PlanItem[]; left: Task[] } {
  const day = o.day ?? today(), now = o.now ?? nowMin(), open = o.start ?? 480, close = o.end ?? 1320, most = o.most ?? 300, taken: Pick<Block, 'date' | 'start' | 'dur'>[] = [...blocks], load = new Map<string, number>(), items: PlanItem[] = [], left: Task[] = [], planned = new Set(blocks.filter((b) => b.task && b.date >= day).map((b) => b.task));
  const queue = tasks.filter((t) => !t.done && !t.up && !planned.has(t.id)).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || (b.pri ?? 0) - (a.pri ?? 0) || (a.est ?? 60) - (b.est ?? 60));
  for (const t of queue) {
    let need = Math.max(15, up15(t.est ?? 60)); const mine: PlanItem[] = [];
    for (let i = 0; i < o.days && need > 0; i++) {
      const date = addDays(o.from, i); if (date < day || (t.due && t.due >= day && date > t.due)) continue;
      const lo = date === day ? Math.max(open, up15(now + 10)) : open, hi = t.due === date && t.at !== undefined ? Math.min(close, t.at) : close;
      for (const [a, z] of freeTime(taken, date, lo, hi)) {
        const room = Math.min(z - up15(a), need, 120, most - (load.get(date) ?? 0)), dur = Math.floor(room / 15) * 15; if (dur < Math.min(need, 30)) continue;
        const it = { task: t, date, start: up15(a), dur }; mine.push(it); taken.push(it); load.set(date, (load.get(date) ?? 0) + dur); need -= dur; break;
      }
    }
    if (need > 0 && !mine.length) left.push(t); items.push(...mine);
  }
  return { items: items.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start), left };
}
const esc = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
/** Calendar file with local clock times, readable by Google Calendar and phones. */
export function ics(blocks: Block[], stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '')) {
  const at = (d: string, m: number) => { const x = m >= 1440 ? addDays(d, Math.floor(m / 1440)) : d, k = m % 1440; return `${x.replaceAll('-', '')}T${String(Math.floor(k / 60)).padStart(2, '0')}${String(k % 60).padStart(2, '0')}00`; };
  const fold = (l: string) => { const out: string[] = []; let s = l; while (s.length > 70) { out.push(s.slice(0, 70)); s = ` ${s.slice(70)}`; } out.push(s); return out.join('\r\n'); };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Schedule//ID', 'CALSCALE:GREGORIAN', ...blocks.flatMap((b) => ['BEGIN:VEVENT', `UID:${b.id}@schedule`, `DTSTAMP:${stamp}`, ...(b.start === undefined ? [`DTSTART;VALUE=DATE:${b.date.replaceAll('-', '')}`] : [`DTSTART:${at(b.date, b.start)}`, `DTEND:${at(b.date, b.start + (b.dur ?? 60))}`]), `SUMMARY:${esc(b.title)}`, ...(b.place ? [`LOCATION:${esc(b.place)}`] : []), ...(b.note ? [`DESCRIPTION:${esc(b.note)}`] : []), 'END:VEVENT']), 'END:VCALENDAR'].map(fold).join('\r\n');
}
