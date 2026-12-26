import assert from 'node:assert/strict';
import test from 'node:test';
import { clash, firstFree, moveHours, runAt, seats, sortAt, spreadOps } from '../shared/slots.ts';
import type { Block, Task } from '../shared/types.ts';
const D = '2026-12-28', b = (id: string, start: number, dur = 60, x: Partial<Block> = {}): Block => ({ id, date: D, title: id, start, dur, ...x });

test('kursi jam: terisi, kosong, sudah lewat, dan jadwal yang melewati tengah malam', () => {
  const l = [b('kuliah', 480, 90), b('tidur', 1380, 480, { date: '2026-12-27' }), b('lama', 600, 60, { arc: true })], s = seats(l, D, { from: 0, to: 720, step: 30, now: 60 });
  assert.equal(s.length, 24); assert.equal(s[0].by?.id, 'tidur'); assert.equal(s[13].by?.id, 'tidur'); assert.equal(s[14].by, undefined);
  assert.deepEqual(s.filter((x) => x.by?.id === 'kuliah').map((x) => x.at), [480, 510, 540]); assert.equal(s[20].by, undefined); assert.deepEqual([s[1].past, s[2].past], [true, false]);
});
test('bentrok dan waktu kosong pertama', () => {
  const l = [b('a', 480), b('c', 570, 30)]; assert.deepEqual(clash(l, D, 530, 60).map((x) => x.id), ['a', 'c']); assert.deepEqual(clash(l, D, 540, 30), []); assert.deepEqual(clash(l, D, 480, 60, 'a'), []);
  assert.equal(firstFree(l, D, 30), 540); assert.equal(firstFree(l, D, 60), 600); assert.equal(firstFree([b('x', 0, 1440)], D, 15), undefined);
});
test('memindahkan jam menukar isinya, tidak menghilangkan jam lain', () => {
  const c = { 10: 'tidur', 11: 'tidur', 12: 'makan', 13: 'kuliah' }; assert.deepEqual(runAt(c, 11), { from: 10, len: 2, cat: 'tidur' }); assert.equal(runAt(c, 20), null);
  assert.deepEqual(moveHours(c, c, { from: 10, len: 2, to: 12, same: true }).dst, { 12: 'tidur', 13: 'tidur', 10: 'makan', 11: 'kuliah' });
  assert.deepEqual(moveHours(c, c, { from: 10, len: 2, to: 11, same: true }).dst, { 11: 'tidur', 12: 'tidur', 10: 'makan' });
  assert.deepEqual(moveHours(c, { 4: 'jalan' }, { from: 10, len: 2, to: 4, same: false }), { src: { 10: 'jalan', 11: null }, dst: { 4: 'tidur', 5: 'tidur' } });
  assert.deepEqual(moveHours(c, undefined, { from: 10, len: 2, to: 4, same: false, copy: true }), { src: {}, dst: { 4: 'tidur', 5: 'tidur' } });
});
test('urutan di antara dua tetangga', () => {
  const l = [{ id: 'a', sort: 1 }, { id: 'b', sort: 2 }, { id: 'c' }]; assert.deepEqual(sortAt(l, 'x', 'b'), { sort: 1.5, rest: [] }); assert.equal(sortAt(l, 'x', 'a').sort, 0);
  assert.deepEqual(sortAt(l, 'x', null), { sort: 4, rest: [['c', 3]] }); assert.deepEqual(sortAt(l, 'a', 'c'), { sort: 2, rest: [['b', 1], ['c', 3]] });
});
test('satu tugas untuk beberapa hari', () => {
  const t: Task = { id: 't', title: 'Praktikum', due: D, proj: 'p', done: '2026-12-27', arc: true }, days = [D, '2026-12-29', '2026-12-30'], o = { blocks: [b('z', 480, 60, { task: 't' })], now: '2026-12-26T00:00:00Z' };
  const one = spreadOps(t, days, { ...o, mode: 'one', start: 600, dur: 90 }); assert.equal(one.length, 3); assert.deepEqual(one.slice(0, 2).map((x) => x.o === 'set' && [x.k, x.v.date, x.v.start, x.v.task]), [['block', days[1], 600, 't'], ['block', days[2], 600, 't']]); assert.deepEqual(one[2], { o: 'set', k: 'task', i: 't', v: { due: days[2] } });
  assert.deepEqual(spreadOps(t, [days[2]], { blocks: [], now: o.now, mode: 'one', day: D }).map((x) => x.o === 'set' && (x.v.date ?? x.v.due)), [D, days[2], days[2]]); assert.equal(spreadOps(t, [days[2]], { blocks: [], now: o.now, mode: 'one', day: days[1] }).length, 2);
  const each = spreadOps(t, days, { ...o, mode: 'each' }); assert.deepEqual(each.map((x) => x.o === 'set' && [x.k, x.v.due, x.v.done, x.v.arc]), [['task', days[1], undefined, undefined], ['task', days[2], undefined, undefined]]);
});
