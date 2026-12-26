import { useMemo } from 'react';
import { avgDaily, balances, debtState, moneyNow, monthPlan, safeToday } from '../../../../shared/calc.ts';
import { addDays, daysInMonth, monthOf, today } from '../../../../shared/dates.ts';
import type { Tx } from '../../../../shared/types.ts';
import { useAll } from '../../lib/store.ts';
import { useNow } from '../../lib/ui.tsx';

export function useMoney() {
  const wallets = useAll('wallet'), tcats = useAll('tcat'), txs = useAll('tx'), debts = useAll('debt'), bills = useAll('bill'), goals = useAll('goal'), lines = useAll('pline'), plans = useAll('plan'); useNow(60_000); const day = today();
  return useMemo(() => {
    const live = wallets.filter((w) => !w.off), wal = new Map(wallets.map((w) => [w.id, w])), cats = new Map(tcats.map((c) => [c.id, c])), planMap = new Map(plans.map((p) => [p.id, p])), ym = monthOf(day), plan = monthPlan(ym, lines, planMap, txs, cats), m = moneyNow(live, txs, debts, goals);
    const recent = new Set(txs.filter((t) => t.date > addDays(day, -30) && t.date <= day && t.dir === 'out').map((t) => t.date)).size, sparse = recent < 8, daily = sparse && plan.food ? Math.round(plan.food / daysInMonth(ym)) : avgDaily(txs, cats, 30, day);
    return { day, ym, wallets, live, wal, tcats, cats, txs, debts, bills, goals, lines, plans, planMap, bal: balances(wallets, txs), m, plan, safe: safeToday(plan, txs, cats, day, m.free), daily, sparse, state: new Map(debts.map((d) => [d.id, debtState(d, txs)])) };
  }, [wallets, tcats, txs, debts, bills, goals, lines, plans, day]);
}
export type MoneyData = ReturnType<typeof useMoney>;
/** Newest first; records of the same day keep the order in which they were written. */
export const byNewest = (a: Tx, b: Tx) => b.date.localeCompare(a.date) || (b.made ?? '').localeCompare(a.made ?? '') || b.id.localeCompare(a.id);
