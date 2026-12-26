import { useMemo } from 'react';
import { doneOps } from '../../../../shared/actions.ts';
import { relDate, today } from '../../../../shared/dates.ts';
import { nextRepeat } from '../../../../shared/parse.ts';
import { newId, type Op } from '../../../../shared/schema.ts';
import { DEFAULT_COLS, type Block, type Project, type Task } from '../../../../shared/types.ts';
import { act, set, useAll, useSetting } from '../../lib/store.ts';
import { useNow } from '../../lib/ui.tsx';

export const byPlan = (a: Task, b: Task) => (a.due ?? '9').localeCompare(b.due ?? '9') || (a.at ?? 1e4) - (b.at ?? 1e4) || (b.pri ?? 0) - (a.pri ?? 0) || (a.sort ?? 1e9) - (b.sort ?? 1e9) || (a.made ?? '').localeCompare(b.made ?? '');
export function useTasks() {
  const tasks = useAll('task'), projects = useAll('proj'), every = useAll('block'), blocks = useMemo(() => every.filter((b) => !b.park), [every]), [order] = useSetting<string[]>('groups', NONE); useNow(60_000); const day = today();
  return useMemo(() => {
    const proj = new Map(projects.map((p) => [p.id, p])), kids = new Map<string, Task[]>(), live = projects.filter((p) => !p.off), byId = new Map(tasks.map((t) => [t.id, t]));
    for (const t of tasks) if (t.up) { const l = kids.get(t.up); if (l) l.push(t); else kids.set(t.up, [t]); }
    const top = tasks.filter((t) => !t.up || !byId.has(t.up)), kept = top.filter((t) => !proj.get(t.proj ?? '')?.off), shown = kept.filter((t) => !t.arc), open = shown.filter((t) => !t.done).sort(byPlan), work = new Map<string, Block[]>(), parts = new Map<string, Part[]>();
    for (const b of [...blocks].sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? -1) - (b.start ?? -1))) if (b.task && byId.has(b.task)) { const l = work.get(b.task); if (l) l.push(b); else work.set(b.task, [b]); }
    for (const [id, l] of work) { const t = byId.get(id)!; if (t.done || t.arc) continue; const on = [...new Set(l.map((b) => b.date))]; for (const b of l) { const p = { b, t, i: on.indexOf(b.date) + 1, n: on.length }, x = parts.get(b.date); if (x) x.push(p); else parts.set(b.date, [p]); } }
    return { day, tasks, byId, projects, live, proj, kids, top, shown, open, blocks, work, parts, gone: kept.filter((t) => t.arc), groups: groupsOf(live, order), tags: [...new Set(tasks.flatMap((t) => t.tags ?? []))].sort() };
  }, [tasks, projects, blocks, day, order]);
}
export type TaskData = ReturnType<typeof useTasks>;
/** One sitting of a task that is worked on over several days: the i-th day out of n. */
export type Part = { b: Block; t: Task; i: number; n: number };
const NONE: string[] = [];
/** Group names in the order the person chose. Groups without a project yet stay, projects without a group come last. */
export const groupsOf = (projects: Project[], order: string[]) => { const used = [...new Set(projects.map((p) => p.group ?? '').filter(Boolean))]; return [...order, ...used.filter((g) => !order.includes(g))].concat(projects.some((p) => !p.group) ? [''] : []); };
/** Work planned for a day, without the tasks that are already listed there by their deadline. */
export const partsOn = (d: TaskData, x: string) => (d.parts.get(x) ?? []).filter((p) => !p.b.ok && p.t.due !== x && !(x === d.day && p.t.due && p.t.due < x));
/** Gives tasks that already exist to a day, project or column. A finished one comes back as a new copy. */
export const giveOps = (list: Task[], v: { due?: string; proj?: string; col?: string }): Op[] => list.flatMap((t): Op[] => { const x = { ...(v.due ? { due: v.due } : {}), ...(v.proj && v.proj !== t.proj ? { proj: v.proj, col: null } : {}), ...(v.col ? { col: v.col } : {}) }; if (!t.done) return [set('task', t.id, x)]; const { id: _, done: _d, arc: _a, ...rest } = t; return [set('task', newId(), { ...rest, col: undefined, ...x, made: new Date().toISOString() } as never)]; });
/** Puts finished work away, or takes it back. */
export const archive = (list: Task[], on = true) => act(list.map((t) => set('task', t.id, { arc: on || null })), on ? (list.length === 1 ? `Diarsipkan: ${list[0].title}` : `${list.length} tugas diarsipkan`) : `Dikembalikan dari arsip: ${list[0].title}`);
/** The next time a task will be worked on. */
export const nextWork = (t: Task, d: TaskData) => (d.work.get(t.id) ?? []).find((b) => !b.ok && !b.arc && b.date >= d.day);
export const colsOf = (p?: Project) => (p?.cols?.length ? p.cols : DEFAULT_COLS);
export const colOf = (t: Task, cols: ReturnType<typeof colsOf>) => (t.done ? cols.find((c) => c.done) ?? cols.at(-1)! : cols.find((c) => c.id === t.col && !c.done) ?? cols[0]).id;
export const finish = (t: Task, done: boolean, day: string): Op[] => doneOps(t, done, day, done && t.rep ? nextRepeat({ due: t.due, rep: t.rep }, day) : undefined);
export const finishLabel = (t: Task, done: boolean, day: string) => (!done ? `Dibuka lagi: ${t.title}` : t.rep ? `Selesai, berikutnya ${relDate(nextRepeat({ due: t.due, rep: t.rep }, day), day).toLowerCase()}: ${t.title}` : `Selesai: ${t.title}`);
export const change = (t: Task, v: Partial<{ [K in keyof Omit<Task, 'id'>]: Task[K] | null }>, label: string, quiet = false) => act([set('task', t.id, v)], label, quiet);
export const repText = (t: Task) => { const r = t.rep; if (!r) return ''; const D = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']; if (r.days?.length) return r.days.join() === '1,2,3,4,5' ? 'tiap hari kerja' : `tiap ${r.days.map((x) => D[x]).join(', ')}`; const u = { day: 'hari', week: 'minggu', month: 'bulan' }[r.t]; return r.n > 1 ? `tiap ${r.n} ${u}` : `tiap ${u}`; };
/** Removes a task together with its steps. */
export const dropOps = (t: Task, kids: Map<string, Task[]>): Op[] => [{ o: 'del', k: 'task', i: t.id }, ...(kids.get(t.id) ?? []).map((k): Op => ({ o: 'del', k: 'task', i: k.id }))];
