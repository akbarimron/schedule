import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, addMonths, daysInMonth, relDate, startOfWeek, weekday } from '../shared/dates.ts';
import { parseAmount, parseSum, rpShort } from '../shared/money.ts';
import { guessIntent, nextRepeat, parseHours, parseTask, parseTx, takeDate, takeRange, takeTime } from '../shared/parse.ts';

const base = '2026-12-25'; // Friday
test('dates', () => {
  assert.equal(weekday(base), 5); assert.equal(addDays('2026-12-31', 1), '2027-01-01'); assert.equal(startOfWeek(base, 0), '2026-12-20'); assert.equal(startOfWeek(base, 1), '2026-12-21');
  assert.equal(addMonths('2026-12', 1), '2027-01'); assert.equal(addMonths('2027-01', -1), '2026-12'); assert.equal(daysInMonth('2028-02'), 29);
  assert.equal(relDate('2026-12-26', base), 'Besok'); assert.equal(relDate('2026-12-20', base), '5 hari lalu');
  const d = (s: string, past = false) => takeDate(s, base, past).date;
  assert.equal(d('besok kumpul'), '2026-12-26'); assert.equal(d('lusa'), '2026-12-27'); assert.equal(d('senin rapat'), '2026-12-28'); assert.equal(d('jumat depan'), '2027-01-01');
  assert.equal(d('3 jan'), '2027-01-03'); assert.equal(d('12/1'), '2026-01-12'); assert.equal(d('tgl 5'), '2027-01-05'); assert.equal(d('makan kemarin', true), '2026-12-24');
  assert.equal(d('senin makan', true), '2026-12-21'); assert.equal(d('19 nov', true), '2026-11-19'); assert.equal(d('30 des', true), '2025-12-30'); assert.equal(d('3 hari lagi'), '2026-12-28'); assert.equal(d('beli sabun'), null);
});
test('money amounts', () => {
  for (const [s, v] of [['25rb', 25000], ['25.000', 25000], ['1,5jt', 1500000], ['12k', 12000], ['Rp50000', 50000], ['rp 7.500', 7500], ['2,25 juta', 2250000], ['1.250rb', 1250000], ['10,5rb', 10500]] as const) assert.equal(parseAmount(s), v, s);
  assert.equal(parseAmount('abc'), null);
  assert.equal(parseSum('7000+5000'), 12000); assert.equal(parseSum('10k+16k+11k'), 37000); assert.equal(parseSum('3x15rb'), 45000); assert.equal(parseSum('100rb-20rb'), 80000); assert.equal(parseSum('makan'), null);
  assert.equal(rpShort(1412000), '1,4 jt'); assert.equal(rpShort(25000), '25 rb'); assert.equal(rpShort(-940000), '-940 rb');
});
const wallets = [{ id: 'bca', name: 'BCA' }, { id: 'jago', name: 'Jago' }, { id: 'cash', name: 'Dompet Tunai' }, { id: 'spay', name: 'ShopeePay' }];
const cats = [{ id: 'makan', name: 'Makan', dir: 'out', words: ['nasi', 'ayam', 'bakso', 'soto', 'kopi', 'teh'] }, { id: 'kos', name: 'Kos', dir: 'out', words: ['sewa'] }, { id: 'gaji', name: 'Gaji', dir: 'in', words: ['gaji', 'kantor'] }, { id: 'trans', name: 'Transport', dir: 'out', words: ['gojek', 'bensin'] }];
test('spending sentences', () => {
  const tx = (s: string, past?: { note: string; cat: string; wal?: string; dir: string }[]) => parseTx(s, { wallets, cats, base, defWallet: 'bca', past });
  assert.deepEqual(tx('makan 25rb bca bakso'), { dir: 'out', amt: 25000, wal: 'bca', cat: 'makan', note: 'Makan bakso', date: base });
  const mv = tx('transfer 50rb dari bca ke cash')!; assert.deepEqual([mv.dir, mv.wal, mv.to], ['move', 'bca', 'cash']);
  let t = tx('nasi ayam 17.000 jago kemarin')!; assert.equal(t.amt, 17000); assert.equal(t.wal, 'jago'); assert.equal(t.date, '2026-12-24'); assert.equal(t.cat, 'makan');
  t = tx('bakso 10k + 16k + 11k')!; assert.equal(t.amt, 37000);
  t = tx('masuk 400rb dari kantor ke bca')!; assert.equal(t.dir, 'in'); assert.equal(t.cat, 'gaji'); assert.equal(t.wal, 'bca');
  t = tx('+50k dari paman')!; assert.equal(t.dir, 'in'); assert.equal(t.amt, 50000);
  t = tx('transfer 200rb dari jago ke bca')!; assert.deepEqual([t.dir, t.wal, t.to, t.amt], ['move', 'jago', 'bca', 200000]);
  t = tx('topup shopeepay 50rb dari bca')!; assert.deepEqual([t.dir, t.wal, t.to], ['move', 'bca', 'spay']);
  t = tx('tarik tunai 100rb bca')!; assert.deepEqual([t.dir, t.wal, t.to], ['move', 'bca', 'cash']);
  t = tx('bensin 15000 cash')!; assert.deepEqual([t.wal, t.cat, t.amt], ['cash', 'trans', 15000]);
  t = tx('lampu 80rb', [{ note: 'Lampu kamar', cat: 'kos', wal: 'jago', dir: 'out' }])!; assert.equal(t.cat, 'kos');
  assert.equal(tx('makan siang bareng'), null); assert.equal(tx('rapat 2026-12-30'), null);
});
test('clock and ranges', () => {
  const r = (s: string) => { const x = takeRange(s); return x && [x.from / 60, x.to / 60]; };
  assert.deepEqual(r('tidur 22-5'), [22, 29]); assert.deepEqual(r('kuliah 8-10'), [8, 10]); assert.deepEqual(r('belajar 13.30-15'), [13.5, 15]); assert.deepEqual(r('jam 7 malam sampai 9'), [19, 21]);
  assert.deepEqual(r('20.00-21.30'), [20, 21.5]); assert.deepEqual(r('9-11 malam'), [21, 23]); assert.deepEqual(r('tidur 11 malam sampai 5 pagi'), [23, 29]); assert.equal(r('halaman 12'), null); assert.equal(r('12/1'), null);
  assert.equal(takeTime('jam 9')?.at, 540); assert.equal(takeTime('jam 7 malam')?.at, 1140); assert.equal(takeTime('09.30')?.at, 570); assert.equal(takeTime('3 sore')?.at, 900); assert.equal(takeTime('bab 3'), null);
});
test('hours of a day', () => {
  const c = [['S', 'Sleep'], ['C', 'College'], ['ST', 'Study'], ['WO', 'Workout'], ['ET', 'Eat and cook'], ['CH', 'Chill'], ['P', 'Pray']].map(([code, name]) => ({ id: code, code, name }));
  const h = parseHours('tidur 22-5, kuliah 8-10 terus belajar 10-12 dan makan 12-13, gym jam 4 sore sampai 6', c);
  assert.deepEqual(h.items.map((x) => [x.cat, x.from / 60, x.to / 60]), [['S', 22, 29], ['C', 8, 10], ['ST', 10, 12], ['ET', 12, 13], ['WO', 16, 18]]); assert.deepEqual(h.missed, []);
  assert.deepEqual(parseHours('belajar 8-10, rebahan 1 jam', c).items.at(-1), { cat: 'CH', from: 600, to: 660 });
  assert.deepEqual(parseHours('ngelamun 3-4', c).missed, ['ngelamun 3-4']);
  const g = (s: string) => parseHours(s, c).items.map((x) => `${x.cat} ${x.from / 60}-${x.to / 60}`).join(' ');
  assert.equal(g('kuliah 8-10 belajar 10-12'), 'C 8-10 ST 10-12'); assert.equal(g('8-10 kuliah 10-12 belajar'), 'C 8-10 ST 10-12'); assert.equal(g('tidur 22-5 kuliah jam 8 sampai 10 rebahan 1 jam'), 'S 22-29 C 8-10 CH 10-11'); assert.equal(g('gym jam 7 malam sampai 8 belajar 20-21'), 'WO 19-20 ST 20-21');
});
test('tasks', () => {
  const projects = [{ id: 'panitia', name: 'Panitia Acara' }, { id: 'lab', name: 'Lab 1 Fisika' }];
  const p = (s: string) => parseTask(s, { projects, base });
  assert.deepEqual(p('kumpul laporan PBO besok jam 9 !1 #panitia'), { title: 'Kumpul laporan PBO', tags: [], pri: 3, proj: 'panitia', due: '2026-12-26', at: 540 });
  let t = p('gym senin 20-21.30'); assert.deepEqual([t.title, t.due, t.at, t.est], ['Gym', '2026-12-28', 1200, 90]);
  t = p('baca buku tiap hari jam 6 sore'); assert.deepEqual([t.title, t.rep, t.at, t.due], ['Baca buku', { t: 'day', n: 1 }, 1080, base]);
  t = p('rapat panitia tiap senin dan kamis'); assert.deepEqual([t.rep, t.due], [{ t: 'week', n: 1, days: [1, 4] }, '2026-12-28']);
  t = p('revisi bab 3 deadline 30 des'); assert.deepEqual([t.title, t.due], ['Revisi bab 3', '2026-12-30']);
  t = p('rakit sensor 2 kipas'); assert.deepEqual([t.title, t.due, t.at], ['Rakit sensor 2 kipas', undefined, undefined]);
  t = p('edit video selama 2 jam #konten'); assert.deepEqual([t.title, t.est, t.tags], ['Edit video', 120, ['konten']]);
  assert.equal(nextRepeat({ due: '2026-01-31', rep: { t: 'month', n: 1 } }, '2026-01-31'), '2026-02-28');
  assert.equal(nextRepeat({ due: '2026-12-01', rep: { t: 'day', n: 1 } }, base), '2026-12-26');
  assert.equal(nextRepeat({ due: base, rep: { t: 'week', n: 1, days: [1, 4] } }, base), '2026-12-28');
});
test('intent', () => {
  assert.equal(guessIntent('makan 25rb'), 'money'); assert.equal(guessIntent('berapa pengeluaran minggu ini?'), 'ask'); assert.equal(guessIntent('kumpul tugas besok'), 'task'); assert.equal(guessIntent('susun jadwal minggu depan'), 'ask');
});
