// Turns "what the user meant" into operations. Used by the quick box in the browser and by the AI on the server.
import { addDays, clock, durText, fmtDate, relDate } from './dates.ts';
import { L } from './lang.ts';
import { rp } from './money.ts';
import type { HourGuess, TaskGuess, TxGuess } from './parse.ts';
import { newId, type Op } from './schema.ts';
import type { Block, Cat, Debt, Project, Task, TCat, Tx, Wallet } from './types.ts';

export type Action = { kind: 'tx' | 'hours' | 'task' | 'block' | 'debt' | 'done' | 'note'; label: string; detail?: string; ops: Op[] };
type Ref = { wallets: Wallet[]; tcats: TCat[]; cats: Cat[]; projects: Project[] };
const join = (a: (string | undefined | false | 0)[]) => a.filter(Boolean).join(', ');
const strip = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as Record<string, unknown>;

export function txAction(g: TxGuess & { debt?: string }, r: Pick<Ref, 'wallets' | 'tcats'>, now = new Date().toISOString()): Action {
  const w = r.wallets.find((x) => x.id === g.wal)?.name, to = r.wallets.find((x) => x.id === g.to)?.name, c = r.tcats.find((x) => x.id === g.cat)?.name;
  const verb = g.dir === 'move' ? L('Pindah', 'Transfer') : g.dir === 'in' ? L('Masuk', 'Income') : L('Keluar', 'Expense');
  return { kind: 'tx', label: `${verb} ${rp(g.amt)}${g.note ? `, ${g.note}` : ''}`, detail: join([g.dir === 'move' ? `${w ?? L('dompet', 'wallet')} ${L('ke', 'to')} ${to ?? L('dompet', 'wallet')}` : w, c, relDate(g.date)]),
    ops: [{ o: 'set', k: 'tx', i: newId(), v: strip({ date: g.date, dir: g.dir, amt: g.amt, wal: g.wal, to: g.dir === 'move' ? g.to : undefined, cat: g.dir === 'move' ? undefined : g.cat, note: g.note, debt: g.debt, made: now }) }] };
}
/** Hours may cross midnight. A night that has not started yet today is last night. */
export function hourOps(items: HourGuess[], date: string, nowMin?: number): Op[] {
  const days = new Map<string, Record<string, string>>();
  for (const it of items) {
    let from = Math.round(it.from / 30), to = Math.round(it.to / 30), base = date;
    if (to > 48 && nowMin !== undefined && nowMin < it.from) base = addDays(date, -1);
    if (to <= from) to = from + 1;
    for (let s = from; s < to; s++) { const d = s >= 48 ? addDays(base, 1) : base; const m = days.get(d) ?? {}; m[s % 48] = it.cat; days.set(d, m); }
    from = 0;
  }
  return [...days].map(([i, c]) => ({ o: 'set', k: 'day', i, v: { c } }) as Op);
}
export function hoursAction(items: HourGuess[], date: string, cats: Cat[], nowMin?: number): Action {
  const name = (id: string) => cats.find((c) => c.id === id)?.name ?? id;
  return { kind: 'hours', label: items.map((x) => `${name(x.cat)} ${clock(x.from)} ${L('sampai', 'to')} ${clock(x.to)}`).join(', '), detail: fmtDate(date), ops: hourOps(items, date, nowMin) };
}
export const noDue = () => L('tanpa tenggat', 'no due date');
export function taskAction(g: TaskGuess & { note?: string; col?: string; up?: string }, projects: Project[], now = new Date().toISOString()): Action {
  const p = projects.find((x) => x.id === g.proj)?.name;
  return { kind: 'task', label: g.title, detail: join([g.due && relDate(g.due), g.at !== undefined && `${L('jam', 'at')} ${clock(g.at)}`, g.est && durText(g.est), p, g.pri === 3 ? L('penting', 'important') : undefined]) || noDue(),
    ops: [{ o: 'set', k: 'task', i: newId(), v: strip({ title: g.title, note: g.note, due: g.due, at: g.at, est: g.est, pri: g.pri, proj: g.proj, col: g.col, up: g.up, rep: g.rep, tags: g.tags?.length ? g.tags : undefined, made: now }) }] };
}
export function blockAction(b: Omit<Block, 'id'>, projects: Project[]): Action {
  const p = projects.find((x) => x.id === b.proj)?.name;
  return { kind: 'block', label: b.title, detail: join([fmtDate(b.date), b.start !== undefined && `${clock(b.start)} ${L('sampai', 'to')} ${clock(b.start + (b.dur ?? 60))}`, p, b.place]), ops: [{ o: 'set', k: 'block', i: newId(), v: strip(b) }] };
}
export function payAction(d: Debt, amt: number, date: string, wal: string | undefined, now = new Date().toISOString()): Action {
  const dir: Tx['dir'] = d.type === 'lend' ? 'in' : 'out';
  return { kind: 'debt', label: `${d.type === 'lend' ? L('Terima', 'Receive') : d.type === 'hold' ? L('Kembalikan', 'Return') : L('Bayar', 'Pay')} ${d.name} ${rp(amt)}`, detail: relDate(date), ops: [{ o: 'set', k: 'tx', i: newId(), v: strip({ date, dir, amt, wal: wal ?? d.wal, cat: d.cat, note: d.name, debt: d.id, made: now }) }] };
}
export const doneOps = (t: Task, done: boolean, date: string, next?: string): Op[] => (done && t.rep && next ? [{ o: 'set', k: 'task', i: t.id, v: { due: next } }] : [{ o: 'set', k: 'task', i: t.id, v: { done: done ? date : null, ...(done ? {} : { arc: null }) } }]);
