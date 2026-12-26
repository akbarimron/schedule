import assert from 'node:assert/strict';
import { test } from 'node:test';
import { balances, billNext, dayScore, debtState, forecast, levelOf, moneyNow, monthPlan, runs, safeToday, streak, weightAt } from '../shared/calc.ts';
import { applyOp, badOp, invertOp, type Op } from '../shared/schema.ts';
import type { Cat, Debt, Habit, PlanLine, TCat, Tx, Wallet } from '../shared/types.ts';

test('operations merge, invert and reject', () => {
  const op: Op = { o: 'set', k: 'day', i: '2026-12-25', v: { c: { 0: 'S', 1: 'S' }, hi: 'Libur' } };
  const a = applyOp(undefined, op)!; assert.deepEqual(a, { c: { 0: 'S', 1: 'S' }, hi: 'Libur' });
  const op2: Op = { o: 'set', k: 'day', i: '2026-12-25', v: { c: { 1: null, 2: 'ST' }, hi: null, rate: 80 } };
  const b = applyOp(a, op2)!; assert.deepEqual(b, { c: { 0: 'S', 2: 'ST' }, rate: 80 });
  assert.deepEqual(applyOp(b, invertOp(a, op2)), a); assert.equal(applyOp(a, invertOp(undefined, op)), undefined);
  const del: Op = { o: 'del', k: 'day', i: 'x' }; assert.deepEqual(applyOp(applyOp(a, del), invertOp(a, del)), a);
  assert.equal(badOp(op), null); assert.match(badOp({ o: 'set', k: 'day', i: 'x', v: { nope: 1 } })!, /tidak dikenal/); assert.match(badOp({ o: 'set', k: 'nope', i: 'x', v: {} })!, /jenis/);
  assert.match(badOp({ o: 'set', k: 'day', i: '../x y', v: {} })!, /id/); assert.match(badOp({ o: 'set', k: 'tx', i: 'x', v: { amt: '5' } })!, /angka/); assert.match(badOp(JSON.parse('{"o":"set","k":"set","i":"ui","v":{"v":{"__proto__":1}}}'))!, /kunci/);
  assert.match(badOp({ o: 'set', k: 'day', i: 'x', v: { constructor: 'a' } })!, /tidak dikenal/);
});
test('scores follow the weight that was in force that day', () => {
  const cats = new Map<string, Cat>([['S', { id: 'S', name: 'Sleep', code: 'S', color: '', w: [['2026-02-01', 1], ['2026-04-01', 0]] }], ['ST', { id: 'ST', name: 'Study', code: 'ST', color: '', w: [['2026-02-01', 5]] }]]);
  const c = { 0: 'S', 1: 'S', 2: 'ST', 3: 'ST', 4: 'ST' };
  assert.equal(weightAt(cats.get('S'), '2026-03-31'), 1); assert.equal(dayScore({ id: '2026-03-01', c }, cats), 8.5); assert.equal(dayScore({ id: '2026-12-01', c }, cats), 7.5);
  assert.equal(levelOf(50).label, 'Sangat produktif'); assert.equal(levelOf(-3).label, 'Tidak produktif');
  assert.deepEqual(runs(c), [{ cat: 'S', from: 0, to: 2 }, { cat: 'ST', from: 2, to: 5 }]);
});
test('streaks', () => {
  const h: Habit = { id: 'h', name: 'Membaca', done: { '2026-12-22': 1, '2026-12-23': 1, '2026-12-24': 1 } };
  assert.equal(streak(h, '2026-12-25'), 3); assert.equal(streak({ ...h, done: { ...h.done, '2026-12-25': 1 } }, '2026-12-25'), 4); assert.equal(streak(h, '2026-12-27'), 0);
});
// Made up numbers, small enough to add up by hand
const wallets: Wallet[] = [{ id: 'bank', name: 'Bank', open: 1000000, hold: 50000 }, { id: 'digital', name: 'Bank digital', open: 5000000 }, { id: 'cash', name: 'Tunai', open: 100000 }];
const cats = new Map<string, TCat>([['makan', { id: 'makan', name: 'Makan', dir: 'out', group: 'harian' }], ['kos', { id: 'kos', name: 'Kos', dir: 'out', group: 'kos' }], ['titip', { id: 'titip', name: 'Kewajiban', dir: 'out', group: 'titipan' }]]);
const out = (date: string, wal: string, amt: number, extra: Partial<Tx> = {}): Tx => ({ id: date + amt, date, dir: 'out', wal, amt, cat: 'makan', ...extra });
const txs: Tx[] = [out('2026-11-18', 'bank', 10000), out('2026-11-19', 'bank', 20000), out('2026-11-19', 'digital', 30000), out('2026-11-20', 'bank', 40000), { id: 'in', date: '2026-11-27', dir: 'in', wal: 'bank', amt: 50000, cat: 'gaji' },
  out('2026-11-17', 'bank', 25000, { past: true }), { id: 'p2', date: '2026-11-18', dir: 'in', wal: 'bank', amt: 200000, past: true }, out('2026-11-18', 'bank', 500000, { past: true, cat: 'titip', debt: 'lunas' })];
const debts: Debt[] = [{ id: 'sewa', name: 'Sewa', type: 'owe', total: 1200000, per: 300000 }, { id: 'tiket', name: 'Tiket', type: 'owe', total: 400000 }, { id: 'kas', name: 'Kas acara', type: 'hold', total: 600000 }, { id: 'lunas', name: 'Iuran', type: 'owe', total: 500000 }, { id: 'pinjam', name: 'Dipinjam teman', type: 'lend', total: 250000 }];
test('money adds up over wallets, debts and the month plan', () => {
  const b = balances(wallets, txs); assert.equal(b.get('bank')!.free, 930000); assert.equal(b.get('digital')!.free, 4970000); assert.equal(b.get('cash')!.free, 100000);
  assert.deepEqual(debtState(debts[3], txs), { paid: 500000, left: 0, pct: 1 });
  const m = moneyNow(wallets, txs, debts); assert.equal(m.liquid, 6000000); assert.equal(m.owed, 2200000); assert.equal(m.free, 3800000); assert.equal(m.forecast, 4050000);
  const lines: PlanLine[] = [{ id: 'in', name: 'Pemasukan', type: 'in', amt: 1500000 }, { id: 'gym', name: 'Gym', type: 'fixed', amt: 100000 }, { id: 'net', name: 'Internet', type: 'fixed', amt: 50000 }, { id: 'sewa', name: 'Sewa', type: 'fixed', amt: 300000, from: '2026-12' }, { id: 'food', name: 'Makan', type: 'food', amt: 800000 }];
  const nov = monthPlan('2026-11', lines, new Map(), txs, cats); assert.deepEqual([nov.rest, nov.save, nov.spent, nov.state], [1350000, 550000, 125000, 'ok']);
  const dec = monthPlan('2026-12', lines, new Map(), txs, cats); assert.deepEqual([dec.rest, dec.save], [1050000, 250000]);
  assert.equal(monthPlan('2026-12', lines, new Map([['2026-12', { id: '2026-12', o: { food: 700000 } }]]), txs, cats).save, 350000);
  const s = safeToday({ ...dec, spent: 300000 }, [...txs, out('2026-12-25', 'bank', 20000)], cats, '2026-12-25'); assert.equal(s.days, 7); assert.equal(s.perDay, 74000); assert.equal(s.left, 54000);
  const moved = balances(wallets, [...txs, { id: 'm', date: '2026-12-01', dir: 'move', wal: 'digital', to: 'bank', amt: 100000 }]); assert.equal(moved.get('bank')!.raw, 1080000); assert.equal(moved.get('digital')!.raw, 4870000);
});
test('bills and forecast', () => {
  assert.equal(billNext({ id: 'b', name: 'Kos', amt: 1, every: 'month', next: '2026-01-31' }, '2026-01-31'), '2026-02-28');
  const f = forecast(1_000_000, 10, 10_000, [{ id: 'b', name: 'Gym', amt: 150_000, every: 'month', next: '2026-12-28' }], [], [], '2026-12-25');
  assert.equal(f.length, 11); assert.equal(f[0].v, 1_000_000); assert.equal(f[3].v, 820_000); assert.equal(f[3].note, 'Gym'); assert.equal(f[10].v, 750_000);
});
