// Places in a day and places in a list: which minutes are taken, where something fits, what makes room for what.
import { addDays } from './dates.ts';
import { newId, type Op } from './schema.ts';
import type { Block, Task } from './types.ts';

/** The minutes of `date` a block takes, also when it began the evening before. Archived blocks take none. */
export function span(b: Block, date: string): [number, number] | null {
  if (b.start === undefined || b.arc) return null; const z = b.start + (b.dur ?? 60);
  if (b.date === date) return [b.start, z]; return z > 1440 && addDays(b.date, 1) === date ? [0, z - 1440] : null;
}
export const clash = (blocks: Block[], date: string, start: number, dur: number, skip?: string) => blocks.filter((b) => { if (b.id === skip) return false; const s = span(b, date); return !!s && s[0] < start + dur && s[1] > start; });
export type Seat = { at: number; by?: Block; past: boolean };
/** One seat per step. A seat is taken when any block touches it. */
export function seats(blocks: Block[], date: string, o: { from: number; to: number; step: number; now?: number; skip?: string }): Seat[] {
  const day = blocks.filter((b) => b.id !== o.skip).flatMap((b) => { const s = span(b, date); return s ? [{ b, s }] : []; }).sort((x, y) => x.s[0] - y.s[0]), out: Seat[] = [];
  for (let at = o.from; at < o.to; at += o.step) out.push({ at, by: day.find(({ s }) => s[0] < at + o.step && s[1] > at)?.b, past: o.now !== undefined && at + o.step <= o.now });
  return out;
}
/** The first quarter hour where `dur` fits. */
export function firstFree(blocks: Block[], date: string, dur: number, o: { from?: number; to?: number; skip?: string } = {}): number | undefined {
  const to = o.to ?? 1380; for (let at = Math.ceil((o.from ?? 480) / 15) * 15; at + dur <= to; at += 15) if (!clash(blocks, date, at, dur, o.skip).length) return at; return undefined;
}

type Slots = Record<string, string> | undefined;
type Patch = Record<string, string | null>;
/** Moves a stretch of recorded hours. What stood in the way takes the place that came free, so no hour is lost. */
export function moveHours(src: Slots, dst: Slots, o: { from: number; len: number; to: number; same: boolean; copy?: boolean }): { src: Patch; dst: Patch } {
  const cat = src?.[o.from], out = { src: {} as Patch, dst: {} as Patch }; if (!cat || (o.same && o.from === o.to)) return out;
  const take = Array.from({ length: o.len }, (_, i) => o.to + i), left = Array.from({ length: o.len }, (_, i) => o.from + i).filter((s) => !o.same || !take.includes(s)), pushed = take.filter((s) => !o.same || s < o.from || s >= o.from + o.len).map((s) => dst?.[s] ?? null);
  for (const s of take) out.dst[s] = cat; if (o.copy) return out;
  left.forEach((s, i) => { (o.same ? out.dst : out.src)[s] = pushed[i] ?? null; }); return out;
}
/** The stretch around a slot that holds the same activity. */
export function runAt(c: Slots, slot: number): { from: number; len: number; cat: string } | null {
  const cat = c?.[slot]; if (!cat) return null; let a = slot, z = slot + 1; while (a > 0 && c![a - 1] === cat) a--; while (z < 48 && c![z] === cat) z++; return { from: a, len: z - a, cat };
}
/** A sort number between two neighbours. When there is no room left the whole list is numbered again. */
export function sortAt(list: { id: string; sort?: number }[], id: string, before: string | null): { sort: number; rest: [string, number][] } {
  const l = list.filter((x) => x.id !== id), n = before ? l.findIndex((x) => x.id === before) : -1, i = n < 0 ? l.length : n, a = l[i - 1]?.sort, b = l[i]?.sort;
  if ((i === 0 || a !== undefined) && (i === l.length || b !== undefined) && !(a !== undefined && b !== undefined && b - a < 1e-6)) return { sort: a === undefined ? (b ?? 1) - 1 : b === undefined ? a + 1 : (a + b) / 2, rest: [] };
  return { sort: i + 1, rest: l.map((x, k): [string, number] => [x.id, k < i ? k + 1 : k + 2]).filter(([x, s]) => l.find((y) => y.id === x)!.sort !== s) };
}

/** The same task on more days. `one` keeps a single task with a part in the schedule of each day, the day it already had included. `each` makes a task per day. */
export function spreadOps(t: Task, days: string[], o: { mode: 'one' | 'each'; start?: number; dur?: number; blocks: Block[]; now: string; day?: string }): Op[] {
  if (o.mode === 'each') return days.filter((d) => d !== t.due).map((due, i) => { const { id: _, done: _d, arc: _a, ...v } = t; return { o: 'set', k: 'task', i: newId(), v: { ...v, due, made: new Date(Date.parse(o.now) + i).toISOString() } }; });
  const have = new Set(o.blocks.filter((b) => b.task === t.id).map((b) => b.date)), last = [...days].sort().at(-1), first = t.due && last && t.due < last && t.due >= (o.day ?? '') ? [t.due] : [];
  return [...[...new Set([...first, ...days])].filter((d) => !have.has(d)).map((date): Op => ({ o: 'set', k: 'block', i: newId(), v: { title: t.title, date, task: t.id, ...(t.proj ? { proj: t.proj } : {}), ...(o.start === undefined ? {} : { start: o.start, dur: o.dur ?? t.est ?? 60 }) } })), ...(last && (!t.due || t.due < last) ? [{ o: 'set', k: 'task', i: t.id, v: { due: last } } as Op] : [])];
}
