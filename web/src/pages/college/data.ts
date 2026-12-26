import { useMemo } from 'react';
import { addDays, nowMin, startOfWeek, today } from '../../../../shared/dates.ts';
import { catOf } from '../../../../shared/parse.ts';
import { KINDS, newId, type Op } from '../../../../shared/schema.ts';
import type { Block, Cat, Day, Project, Task, WTplBlock } from '../../../../shared/types.ts';
import { act, del, set, useAll, useSetting } from '../../lib/store.ts';

export const SAND = '#d9cdbb';
export const blockColor = (b: { color?: string; proj?: string }, projects: Map<string, Project>) => b.color ?? projects.get(b.proj ?? '')?.color ?? SAND;
export const endOf = (b: Pick<Block, 'start' | 'dur'>) => (b.start ?? 0) + (b.dur ?? 60);
/** Only what a block stores. What the screen adds to it, such as its lane, stays behind. */
export const bare = (b: Omit<Block, 'id'>): Parameters<typeof set<'block'>>[2] => Object.fromEntries(Object.entries(b).filter(([k, x]) => k in KINDS.block.f && x !== undefined && x !== ''));
export function useWeek(date: string) {
  const [first] = useSetting('firstDay', 0), from = startOfWeek(date, first), all = useAll('block'), projects = useAll('proj'), tasks = useAll('task'), weeks = useAll('week'), day = today();
  return useMemo(() => {
    const blocks = all.filter((b) => !b.park), parked = all.filter((b) => b.park), to = addDays(from, 6), days = Array.from({ length: 7 }, (_, i) => addDays(from, i)), proj = new Map(projects.map((p) => [p.id, p])), task = new Map(tasks.map((t) => [t.id, t])), every = blocks.filter((b) => b.date >= from && b.date <= to), mine = every.filter((b) => !b.arc), by = new Map(days.map((d) => [d, mine.filter((b) => b.date === d).sort((a, b) => (a.start ?? -1) - (b.start ?? -1) || (a.sort ?? 0) - (b.sort ?? 0))]));
    return { first, from, to, days, day, blocks, parked, mine, every, gone: every.filter((b) => b.arc), by, projects, live: projects.filter((p) => !p.off), proj, tasks, task, note: weeks.find((w) => w.id >= from && w.id <= to) };
  }, [first, from, all, projects, tasks, weeks, day]);
}
export type WeekData = ReturnType<typeof useWeek>;
/** Ticks a block. A task split over several blocks is finished with its last one. */
export function finishBlock(w: { blocks: Block[]; task: Map<string, Task>; day: string }, b: Block, ok: boolean) {
  const k = w.task.get(b.task ?? ''), more = w.blocks.some((x) => x.id !== b.id && x.task === b.task && !x.ok);
  act([set('block', b.id, { ok: ok || null, ...(ok ? {} : { arc: null }) }), ...(k && !k.rep && (ok ? !more : k.done) ? [set('task', k.id, { done: ok ? w.day : null, ...(ok ? {} : { arc: null }) })] : [])], ok ? `Selesai: ${b.title}` : `Dibuka lagi: ${b.title}`);
}
export const stash = (list: Block[], on = true) => act(list.map((b) => set('block', b.id, { arc: on || null })), on ? (list.length === 1 ? `Diarsipkan: ${list[0].title}` : `${list.length} jadwal diarsipkan`) : `Dikembalikan: ${list[0].title}`);
/** Takes a block off the schedule. Its task is waiting again; a block without one becomes a task. Returns that task. */
export function sendBack(w: { task: Map<string, Task> }, b: Block) {
  const k = w.task.get(b.task ?? ''), id = k?.id ?? newId(), back: Op[] = !k ? [set('task', id, { title: b.title, made: new Date().toISOString(), ...(b.proj ? { proj: b.proj } : {}), ...(b.dur ? { est: b.dur } : {}), ...(b.note ? { note: b.note } : {}) })] : k.done || k.arc ? [set('task', id, { done: null, arc: null })] : [];
  act([del('block', b.id), ...back], `Kembali ke daftar: ${b.title}`); return id;
}
/** Copies blocks to other dates. What is already there stays, and nothing is added twice. */
export function copyOps(list: { b: Omit<Block, 'id'>; date: string }[], have: Block[], task?: Map<string, Task>): Op[] {
  const seen = new Set(have.map((b) => `${b.date}|${b.start ?? ''}|${b.title}`)); return list.flatMap(({ b, date }) => { const key = `${date}|${b.start ?? ''}|${b.title}`; if (seen.has(key)) return []; seen.add(key); const t = task?.get(b.task ?? ''); if (t?.done && !t.rep) return []; return [set('block', newId(), bare({ ...b, date, ok: undefined, arc: undefined }))]; });
}
export const asTpl = (b: Block, first: number): WTplBlock => ({ day: (new Date(`${b.date}T12:00`).getDay() - first + 7) % 7, title: b.title, start: b.start, dur: b.dur, color: b.color, proj: b.proj, cat: b.cat });
/** What happened, written into Habit: only finished blocks, only empty hours. */
export function toHabit(w: WeekData, days: Day[], cats: Cat[]) {
  const live = cats.filter((c) => !c.off), known = new Map(days.map((d) => [d.id, d.c ?? {}])), fill = new Map<string, Record<string, string>>(), lost = new Set<string>(); let slots = 0;
  for (const b of w.every) {
    if (b.start === undefined || b.date > w.day || (b.date === w.day && endOf(b) > nowMin() && !b.ok)) continue; const cat = cats.find((c) => c.id === b.cat) ?? catOf(b.title, live) ?? catOf(w.proj.get(b.proj ?? '')?.name ?? '', live); if (!cat) { lost.add(b.title); continue; }
    for (let s = Math.round(b.start / 30); s < Math.round(endOf(b) / 30); s++) { const d = s >= 48 ? addDays(b.date, 1) : b.date, k = String(s % 48), m = fill.get(d) ?? {}; if (known.get(d)?.[k] || m[k]) continue; m[k] = cat.id; fill.set(d, m); slots++; }
  }
  return { ops: [...fill].filter(([, c]) => Object.keys(c).length).map(([d, c]): Op => set('day', d, { c })), hours: slots / 2, lost: [...lost] };
}
