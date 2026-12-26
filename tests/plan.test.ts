import assert from 'node:assert/strict';
import test from 'node:test';
import { autoPlan, freeTime, ics, lanes } from '../shared/plan.ts';
const b = (id: string, date: string, start: number | undefined, dur = 60, x = {}) => ({ id, date, start, dur, title: id, ...x });
test('overlapping blocks share the column, others keep the full width', () => {
  const l = lanes([b('a', 'd', 480, 120), b('b', 'd', 540, 60), b('c', 'd', 600, 60), b('e', 'd', 900)]), of = (id: string) => l.find((x) => x.id === id)!;
  assert.deepEqual([of('a').lane, of('a').lanes], [0, 2]); assert.deepEqual([of('b').lane, of('b').lanes], [1, 2]); assert.deepEqual([of('c').lane, of('c').lanes], [0, 1]); assert.equal(of('e').lanes, 1);
});
test('free time leaves a pause around blocks', () => {
  assert.deepEqual(freeTime([b('a', '2026-12-25', 600, 60)], '2026-12-25', 480, 1320), [[480, 585], [675, 1320]]); assert.deepEqual(freeTime([], '2026-12-25', 480, 1320), [[480, 1320]]);
});
test('automatic planning respects deadlines, the clock and existing blocks', () => {
  const day = '2026-12-25', busy = [b('x', day, 900, 300)];
  const r = autoPlan([{ id: '1', title: 'Laporan', due: day, est: 60 }, { id: '2', title: 'Besar', due: '2026-12-27', est: 180 }, { id: '3', title: 'Selesai', done: day }, { id: '4', title: 'Sudah dijadwal' }], [...busy, b('y', '2026-12-26', 480, 60, { task: '4' })], { from: '2026-12-20', days: 7, day, now: 800 });
  const one = r.items.filter((i) => i.task.id === '1'); assert.equal(one.length, 1); assert.equal(one[0].date, day); assert.ok(one[0].start >= 810 && one[0].start + one[0].dur <= 885 || one[0].start >= 1215, `start ${one[0].start}`);
  const two = r.items.filter((i) => i.task.id === '2'); assert.equal(two.reduce((a, i) => a + i.dur, 0), 180); assert.ok(two.every((i) => i.dur <= 120 && i.date <= '2026-12-27' && i.date >= day)); assert.ok(!r.items.some((i) => i.task.id === '3' || i.task.id === '4'));
  for (const i of r.items) for (const j of r.items) if (i !== j && i.date === j.date) assert.ok(i.start + i.dur <= j.start || j.start + j.dur <= i.start, 'overlap');
});
test('a day that is already over gives nothing', () => { const r = autoPlan([{ id: '1', title: 'x', due: '2026-12-25' }], [], { from: '2026-12-20', days: 6, day: '2026-12-25', now: 1390 }); assert.equal(r.items.length, 0); assert.equal(r.left.length, 1); });
test('calendar file keeps local times and escapes text', () => { const s = ics([b('a', '2026-12-25', 1380, 120, { title: 'Rapat, tim; A' }), b('c', '2026-12-26', undefined)]); assert.match(s, /DTSTART:20261225T230000/); assert.match(s, /DTEND:20261226T010000/); assert.match(s, /SUMMARY:Rapat\\, tim\\; A/); assert.match(s, /DTSTART;VALUE=DATE:20261226/); });
