import assert from 'node:assert/strict';
import { test } from 'node:test';
import { missing, translate } from '../scripts/lang.ts';
import { clock, durText, fmtDate, low, relDate } from '../shared/dates.ts';
import { inLang } from '../shared/lang.ts';
import { dec, parseAmount, rp, rpShort } from '../shared/money.ts';
import { guessIntent, parseHours, parseTask, parseTx, takeDate, takeRange } from '../shared/parse.ts';
import en from '../web/lang/en.ts';

const base = '2026-12-25'; // Friday
test('every text on the pages has an English version', () => { const m = missing(en); assert.deepEqual(m.none, []); assert.deepEqual(m.spare, []); });
test('English texts use every part of the Indonesian ones', () => {
  const parts = (s: string) => new Set([...s.matchAll(/\{(\d+)/g)].map((m) => m[1])); const all = [...Object.entries(en.all), ...Object.values(en.files).flatMap((f) => Object.entries(f))];
  for (const [id, eng] of all) { assert.deepEqual([...parts(eng)].sort(), [...parts(id)].sort(), id); assert.ok(!/[—–]/.test(eng), eng); }
});
test('texts are paired in place, values are left alone', () => {
  const d = { all: { '{0} tugas selesai': '{0} {0:task|tasks} done', Simpan: 'Save', perubahan: '{<:change|changes}' }, files: {}, same: [] };
  const out = translate("const a = `${n} tugas selesai`, k = 'simpan'; const b = <p title='Simpan'>{n} perubahan</p>;", 'x.tsx', d)!;
  assert.match(out, /__pl\(n, "task", "tasks"\)/); assert.match(out, /k = 'simpan'/); assert.match(out, /title=\{\(__en \? "Save" : 'Simpan'\)\}/); assert.match(out, /\$\{__pl\(n, "change", "changes"\)\}` : " perubahan"/);
});
test('dates and numbers follow the language', () => inLang(true, () => {
  assert.equal(fmtDate(base, 'long'), 'Friday, 25 December 2026'); assert.equal(relDate('2026-12-26', base), 'Tomorrow'); assert.equal(relDate('2026-12-24', base), 'Yesterday'); assert.equal(relDate('2026-12-20', base), '5 days ago');
  assert.equal(low('Tomorrow'), 'tomorrow'); assert.equal(low('Friday'), 'Friday'); assert.equal(clock(545), '09:05'); assert.equal(durText(90), '1 hour 30 min'); assert.equal(rp(25000), 'Rp 25,000'); assert.equal(rpShort(1393313), '1.4m'); assert.equal(rpShort(25000), '25k'); assert.equal(dec(1.5), '1.5'); assert.equal(parseAmount('1.5m'), 1500000);
}));
test('English dates and times', () => {
  const d = (s: string, past = false) => takeDate(s, base, past).date;
  assert.equal(d('submit tomorrow'), '2026-12-26'); assert.equal(d('day after tomorrow'), '2026-12-27'); assert.equal(d('monday'), '2026-12-28'); assert.equal(d('next friday'), '2027-01-01'); assert.equal(d('last monday', true), '2026-12-21'); assert.equal(d('in 3 days'), '2026-12-28'); assert.equal(d('2 weeks ago'), '2026-12-11'); assert.equal(d('jan 3'), '2027-01-03'); assert.equal(d('December 30th'), '2026-12-30'); assert.equal(d('next week'), '2026-12-28');
  const r = (s: string) => { const x = takeRange(s)!; return [x.from / 60, x.to / 60]; }; assert.deepEqual(r('from 8 to 10'), [8, 10]); assert.deepEqual(r('10pm-5am'), [22, 29]); assert.deepEqual(r('9am until 11am'), [9, 11]);
});
test('English spending, hours and tasks', () => {
  const wallets = [{ id: 'cash', name: 'Cash' }, { id: 'bank', name: 'Bank' }], cats = [{ id: 'food', name: 'Food', dir: 'out', words: ['lunch'] }, { id: 'pay', name: 'Salary', dir: 'in' }], tx = (s: string) => parseTx(s, { wallets, cats, base, defWallet: 'cash' })!;
  assert.deepEqual(tx('lunch 25k cash yesterday'), { dir: 'out', amt: 25000, wal: 'cash', cat: 'food', note: 'Lunch', date: '2026-12-24' }); assert.equal(tx('received salary 2mil bank').dir, 'in'); assert.equal(tx('received salary 2mil bank').amt, 2e6);
  const m = tx('transfer 50k from bank to cash'); assert.deepEqual([m.dir, m.wal, m.to], ['move', 'bank', 'cash']);
  const act = [{ id: 's', name: 'Tidur', code: 'S' }, { id: 'c', name: 'Kelas', code: 'C' }, { id: 'st', name: 'Belajar', code: 'ST' }];
  assert.deepEqual(parseHours('sleep 10pm-5am, class 8-10 then study 10-12', act), { items: [{ cat: 's', from: 1320, to: 1740 }, { cat: 'c', from: 480, to: 600 }, { cat: 'st', from: 600, to: 720 }], missed: [] });
  const t = (s: string) => parseTask(s, { projects: [{ id: 'p', name: 'Work' }], base });
  assert.deepEqual(t('hand in report tomorrow at 9 #work !1'), { title: 'Hand in report', due: '2026-12-26', at: 540, pri: 3, proj: 'p', tags: [] }); assert.deepEqual(t('gym every monday and thursday').rep, { t: 'week', n: 1, days: [1, 4] }); assert.deepEqual(t('water plants every 2 days').rep, { t: 'day', n: 2 }); assert.equal(t('read paper for 90 min').est, 90); assert.equal(t('remind me to call mom tonight').title, 'Call mom');
  assert.equal(guessIntent('how much did I spend this week?'), 'ask'); assert.equal(guessIntent('lunch 25k'), 'money'); assert.equal(guessIntent('plan the party'), 'task');
});
