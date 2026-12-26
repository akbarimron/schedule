import { L } from './lang.ts';
import { addDays, addMonths, daysInMonth, diffDays, monthOf, range, startOfWeek, today, weekday } from './dates.ts';
import type { Bill, Cat, Day, Debt, Goal, Habit, Plan, PlanLine, TCat, Tx, Wallet } from './types.ts';

// Habit: a day has 48 half-hour slots. A category weight can change over time, so old scores stay as they were.
export const SLOTS = 48;
export const weightAt = (c: Cat | undefined, date: string) => { let w = 0; for (const [from, x] of c?.w ?? []) if (from <= date) w = x; return w; };
export const weightNow = (c: Cat) => c.w?.at(-1)?.[1] ?? 0;
export type Level = { min: number; label: string };
export const DEFAULT_LEVELS: Level[] = [{ min: 50, label: L('Sangat produktif', 'Very productive') }, { min: 35, label: L('Cukup produktif', 'Productive') }, { min: 24, label: L('Kurang produktif', 'Less productive') }, { min: -999, label: L('Tidak produktif', 'Not productive') }];
export const levelOf = (score: number, levels = DEFAULT_LEVELS) => levels.find((l) => score >= l.min) ?? levels[levels.length - 1];
export const levelIndex = (score: number, levels = DEFAULT_LEVELS) => { const i = levels.findIndex((l) => score >= l.min); return i < 0 ? levels.length - 1 : i; };
export function dayScore(day: Day | undefined, cats: Map<string, Cat>) {
  let s = 0; const c = day?.c; if (!c || !day) return 0;
  for (const k in c) s += weightAt(cats.get(c[k]), day.id) / 2;
  return Math.round(s * 10) / 10;
}
export const filled = (day: Day | undefined) => (day?.c ? Object.keys(day.c).length / 2 : 0);
export function hoursBy(days: Iterable<Day>) { const m = new Map<string, number>(); for (const d of days) for (const k in d.c) m.set(d.c[k], (m.get(d.c[k]) ?? 0) + 0.5); return m; }
/** Continuous runs of one category inside a day, for dials and bands. */
export function runs(c: Record<string, string> | undefined) {
  const out: { cat: string; from: number; to: number }[] = [];
  for (let i = 0; i < SLOTS; i++) { const x = c?.[i]; const last = out.at(-1); if (!x) continue; if (last && last.cat === x && last.to === i) last.to = i + 1; else out.push({ cat: x, from: i, to: i + 1 }); }
  return out;
}
export const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

// Checklists
export const habitDue = (h: Habit, date: string) => !h.freq || h.freq.t === 'day' || (h.freq.t === 'days' ? h.freq.d.includes(weekday(date)) : true);
export const habitDone = (h: Habit, date: string) => (h.done?.[date] ?? 0) >= (h.target ?? 1);
export function habitWeek(h: Habit, date: string, first = 0) { const s = startOfWeek(date, first); let n = 0; for (let i = 0; i < 7; i++) if (habitDone(h, addDays(s, i))) n++; return n; }
/** Days (or weeks for weekly habits) in a row. Today only counts once it is done, it never breaks a streak. */
export function streak(h: Habit, date = today(), first = 0) {
  let n = 0;
  if (h.freq?.t === 'week') { let d = startOfWeek(date, first); if (habitWeek(h, d, first) >= h.freq.n) n++; for (let i = 0; i < 300; i++) { d = addDays(d, -7); if (habitWeek(h, d, first) >= h.freq.n) n++; else break; } return n; }
  let d = date; if (habitDone(h, d)) n++;
  for (let i = 0; i < 1000; i++) { d = addDays(d, -1); if (!habitDue(h, d)) continue; if (habitDone(h, d)) n++; else break; }
  return n;
}

// Money
export type Balance = { raw: number; free: number };
/** raw is what the account shows, free leaves out the part that must stay in it. Archived records are already inside the opening balance. */
export function balances(wallets: Wallet[], txs: Tx[], until?: string) {
  const m = new Map(wallets.map((w) => [w.id, w.open ?? 0]));
  for (const t of txs) {
    if (t.past || (until && t.date > until)) continue;
    if (t.wal && m.has(t.wal)) m.set(t.wal, m.get(t.wal)! + (t.dir === 'in' ? t.amt : -t.amt));
    if (t.dir === 'move' && t.to && m.has(t.to)) m.set(t.to, m.get(t.to)! + t.amt);
  }
  return new Map(wallets.map((w) => { const raw = m.get(w.id)!; return [w.id, { raw, free: raw - (w.hold ?? 0) } as Balance]; }));
}
export type DebtState = { paid: number; left: number; pct: number };
export function debtState(d: Debt, txs: Tx[]): DebtState {
  let paid = d.paid0 ?? 0;
  for (const t of txs) if (t.debt === d.id && !(d.loan && t.dir === (d.type === 'lend' ? 'out' : 'in'))) paid += t.amt;
  const left = Math.max(0, d.total - paid);
  return { paid, left, pct: d.total > 0 ? Math.min(1, paid / d.total) : 1 };
}
export type Money = { liquid: number; owed: number; hold: number; debts: number; lend: number; free: number; forecast: number; saved: number };
export function moneyNow(wallets: Wallet[], txs: Tx[], debts: Debt[], goals: Goal[] = []): Money {
  const bal = balances(wallets, txs); let liquid = 0; for (const b of bal.values()) liquid += b.free;
  let owe = 0, hold = 0, lend = 0;
  for (const d of debts) { if (d.off) continue; const { left } = debtState(d, txs); if (d.type === 'owe') owe += left; else if (d.type === 'hold') hold += left; else lend += left; }
  let saved = 0; for (const g of goals) if (!g.off) saved += Math.max(0, goalSaved(g, txs));
  const owed = owe + hold, free = liquid - owed - saved;
  return { liquid, owed, hold, debts: owe, lend, free, forecast: free + lend, saved };
}
export const planAmt = (l: PlanLine, ym: string, plan?: Plan) => plan?.o?.[l.id] ?? ((l.from && ym < l.from) || (l.to && ym > l.to) ? 0 : l.amt);
export type MonthPlan = { ym: string; income: number; fixed: number; rest: number; food: number; save: number; spent: number; state: 'ok' | 'warn' | 'over' };
/** Daily spending leaves out rent, debts, savings and money held for others, the same way the sheet does. */
export const NOT_DAILY = new Set(['kos', 'hutang', 'tabungan', 'titipan']);
export const isDaily = (t: Tx, cats: Map<string, TCat>) => t.dir === 'out' && !NOT_DAILY.has(cats.get(t.cat ?? '')?.group ?? 'harian');
export function monthPlan(ym: string, lines: PlanLine[], plans: Map<string, Plan>, txs: Tx[], cats: Map<string, TCat>): MonthPlan {
  let income = 0, fixed = 0, food = 0; const p = plans.get(ym);
  for (const l of lines) { const a = planAmt(l, ym, p); if (l.type === 'in') income += a; else if (l.type === 'fixed') fixed += a; else food += a; }
  let spent = 0; for (const t of txs) if (monthOf(t.date) === ym && isDaily(t, cats)) spent += t.amt;
  const rest = income - fixed;
  return { ym, income, fixed, rest, food, save: rest - food, spent, state: spent > rest ? 'over' : spent > food ? 'warn' : 'ok' };
}
/** What is left of the daily budget, spread over the remaining days including today. `free` caps it, so a plan never promises money that is not there. */
export function safeToday(plan: MonthPlan, txs: Tx[], cats: Map<string, TCat>, date = today(), free = Infinity) {
  const last = daysInMonth(plan.ym), dayNo = monthOf(date) === plan.ym ? +date.slice(8) : date < plan.ym ? 1 : last;
  let todaySpent = 0; for (const t of txs) if (t.date === date && isDaily(t, cats)) todaySpent += t.amt;
  const left = Math.min(plan.food - (plan.spent - todaySpent), free + todaySpent), days = last - dayNo + 1;
  const perDay = Math.max(0, Math.floor(left / days / 500) * 500);
  return { perDay, left: perDay - todaySpent, days, todaySpent, monthLeft: plan.food - plan.spent };
}
/** Money set aside for a goal stays in the wallets. Moving or receiving adds to it, spending uses it. */
export const goalSaved = (g: Goal, txs: Tx[]) => { let s = g.base ?? 0; for (const t of txs) if (t.goal === g.id) s += t.dir === 'out' ? -t.amt : t.amt; return s; };
export function billNext(b: Bill, after: string) {
  let d = b.next; const day = +b.next.slice(8);
  for (let i = 0; i < 600 && d <= after; i++) {
    if (b.every === 'week') d = addDays(d, 7);
    else { const ym = addMonths(monthOf(d), b.every === 'year' ? 12 : 1); d = `${ym}-${String(Math.min(day, daysInMonth(ym))).padStart(2, '0')}`; }
  }
  return d;
}
/** Projected end-of-day balance: known bills, due debts, average daily spending. */
export function forecast(start: number, days: number, dailyAvg: number, bills: Bill[], debts: Debt[], txs: Tx[], from = today()) {
  const out: { date: string; v: number; note?: string }[] = []; let v = start;
  const events = new Map<string, { a: number; n: string }[]>(); const end = addDays(from, days);
  const push = (d: string, a: number, n: string) => { if (d >= from && d <= end) events.set(d, [...(events.get(d) ?? []), { a, n }]); };
  for (const b of bills) { if (b.off) continue; let d = b.next < from ? billNext(b, addDays(from, -1)) : b.next; for (let i = 0; i < 60 && d <= end; i++) { push(d, -b.amt, b.name); d = billNext({ ...b, next: d }, d); } }
  for (const x of debts) { if (x.off || !x.due) continue; const { left } = debtState(x, txs); if (left > 0) push(x.due < from ? from : x.due, x.type === 'lend' ? left : -left, x.name); }
  for (const d of range(from, end)) { const ev = events.get(d) ?? []; if (d > from) v -= dailyAvg; for (const e of ev) v += e.a; out.push({ date: d, v: Math.round(v), note: ev.map((e) => e.n).join(', ') || undefined }); }
  return out;
}
export const avgDaily = (txs: Tx[], cats: Map<string, TCat>, days = 30, date = today()) => { const from = addDays(date, -days + 1); let s = 0, first = date; for (const t of txs) if (t.date >= from && t.date <= date && isDaily(t, cats)) { s += t.amt; if (t.date < first) first = t.date; } return Math.round(s / Math.max(7, diffDays(first, date) + 1)); };
