// Reads short Indonesian and English sentences, whichever language the pages are in: money, dates, times, tasks and hour ranges. No network, runs while typing.
import { addDays, diffDays, isDate, makeDate, startOfWeek, today, weekday } from './dates.ts';
import { parseAmount, parseSum } from './money.ts';

export type Span = { value: string; rest: string };
const clean = (s: string) => s.replace(/\s+/g, ' ').replace(/^[\s,;.]+|[\s,;]+$/g, '').trim();
const cut = (s: string, m: RegExpExecArray) => clean(`${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}`);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const DAYS: Record<string, number> = { minggu: 0, ahad: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6, sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
const MONTHS: Record<string, number> = { jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, ags: 8, agustus: 8, aug: 8, august: 8, sep: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12 };
const MONTH_RE = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
const DAY_RE = Object.keys(DAYS).sort((a, b) => b.length - a.length).map(esc).join('|');

/** Finds one date expression. `past` makes bare weekdays and day numbers look backwards (for spending notes). */
export function takeDate(text: string, base = today(), past = false): { date: string | null; rest: string } {
  const t = text;
  const hit = (re: RegExp) => re.exec(t);
  let m: RegExpExecArray | null;
  if ((m = hit(/\b(\d{4}-\d{2}-\d{2})\b/)) && isDate(m[1])) return { date: m[1], rest: cut(t, m) };
  if ((m = hit(/\b(hari ini|today|tonight)\b/i))) return { date: base, rest: cut(t, m) };
  if ((m = hit(/\b(besok lusa|lusa)\b/i))) return { date: addDays(base, 2), rest: cut(t, m) };
  if ((m = hit(/\bday after tomorrow\b/i))) return { date: addDays(base, 2), rest: cut(t, m) };
  if ((m = hit(/\bday before yesterday\b/i))) return { date: addDays(base, -2), rest: cut(t, m) };
  if ((m = hit(/\b(besok|bsk|tomorrow|tmr)\b/i))) return { date: addDays(base, 1), rest: cut(t, m) };
  if ((m = hit(/\b(kemarin lusa|kemarin dulu)\b/i))) return { date: addDays(base, -2), rest: cut(t, m) };
  if ((m = hit(/\b(kemarin|kmrn|yesterday)\b/i))) return { date: addDays(base, -1), rest: cut(t, m) };
  if ((m = hit(/\b(\d{1,3})\s*(hari|minggu|bulan)\s+(lagi|lalu)\b/i))) {
    const n = +m[1] * (m[3].toLowerCase() === 'lalu' ? -1 : 1), u = m[2].toLowerCase();
    return { date: addDays(base, u === 'hari' ? n : u === 'minggu' ? n * 7 : n * 30), rest: cut(t, m) };
  }
  if ((m = hit(/\bin\s+(\d{1,3})\s+(day|week|month)s?\b|\b(\d{1,3})\s+(day|week|month)s?\s+ago\b/i))) {
    const n = m[1] ? +m[1] : -m[3], u = (m[2] ?? m[4]).toLowerCase(); return { date: addDays(base, u === 'day' ? n : u === 'week' ? n * 7 : n * 30), rest: cut(t, m) };
  }
  if ((m = hit(/\b(?:minggu depan|next week)\b/i))) return { date: addDays(startOfWeek(base, 1), 7), rest: cut(t, m) };
  if ((m = hit(/\bakhir (?:pekan|minggu)\b|\bweekend\b/i))) { const n = (6 - weekday(base) + 7) % 7; return { date: addDays(base, n), rest: cut(t, m) }; }
  if ((m = hit(new RegExp(`\\b(?:tgl|tanggal)?\\s*(\\d{1,2})\\s+(${MONTH_RE})\\b(?:\\s+(\\d{4}))?`, 'i')))) {
    const mo = MONTHS[m[2].toLowerCase()], y = m[3] ? +m[3] : +base.slice(0, 4);
    let d = makeDate(y, mo, +m[1]);
    if (d && !m[3]) { const gap = diffDays(base, d); if (!past && gap < -60) d = makeDate(y + 1, mo, +m[1]); if (past && gap > 0) d = makeDate(y - 1, mo, +m[1]); }
    if (d) return { date: d, rest: cut(t, m) };
  }
  if ((m = hit(new RegExp(`\\b(?:on\\s+)?(${MONTH_RE})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?![.:]\\d)(?:,?\\s+(\\d{4}))?`, 'i')))) {
    const mo = MONTHS[m[1].toLowerCase()], y = m[3] ? +m[3] : +base.slice(0, 4); let d = makeDate(y, mo, +m[2]);
    if (d && !m[3]) { const gap = diffDays(base, d); if (!past && gap < -60) d = makeDate(y + 1, mo, +m[2]); if (past && gap > 0) d = makeDate(y - 1, mo, +m[2]); }
    if (d) return { date: d, rest: cut(t, m) };
  }
  if ((m = hit(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) {
    const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : +base.slice(0, 4);
    const d = makeDate(y, +m[2], +m[1]); if (d) return { date: d, rest: cut(t, m) };
  }
  if ((m = hit(/\b(?:tgl|tanggal)\s*(\d{1,2})\b/i))) {
    const y = +base.slice(0, 4), mo = +base.slice(5, 7); let d = makeDate(y, mo, +m[1]);
    if (d && !past && d < base) d = mo === 12 ? makeDate(y + 1, 1, +m[1]) : makeDate(y, mo + 1, +m[1]);
    if (d && past && d > base) d = mo === 1 ? makeDate(y - 1, 12, +m[1]) : makeDate(y, mo - 1, +m[1]);
    if (d) return { date: d, rest: cut(t, m) };
  }
  // A lone "minggu" is ambiguous (week or Sunday); it counts as Sunday only with "hari" or next to a time word.
  if ((m = hit(new RegExp(`\\b(?:hari\\s+|on\\s+)?(?:(next|last|this)\\s+)?(${DAY_RE})(?:\\s+(depan|ini|lalu|kemarin))?\\b`, 'i')))) {
    const w = DAYS[m[2].toLowerCase()], e = m[1]?.toLowerCase(), q = e === 'next' ? 'depan' : e === 'last' ? 'lalu' : e === 'this' ? 'ini' : m[3]?.toLowerCase();
    let n = (w - weekday(base) + 7) % 7;
    if (q === 'lalu' || q === 'kemarin' || (past && !q)) n = n === 0 ? (past && !q ? 0 : -7) : n - 7;
    else if (q === 'depan') n = n === 0 ? 7 : diffDays(base, addDays(startOfWeek(base, 1), 7 + ((w + 6) % 7)));
    return { date: addDays(base, n), rest: cut(t, m) };
  }
  return { date: null, rest: clean(t) };
}

const part = (h: number, word?: string) => {
  const w = word?.toLowerCase();
  if (!w) return h;
  if (w === 'malam') return h === 12 ? 24 : h < 5 ? h + 24 : h < 12 ? h + 12 : h;
  if (w === 'sore' || w === 'pm') return h < 12 ? h + 12 : h;
  if (w === 'siang') return h < 7 ? h + 12 : h;
  if (w === 'dini hari' || w === 'subuh' || w === 'pagi' || w === 'am') return h === 12 ? 0 : h;
  return h;
};
const PART = '(?:\\s*(pagi|siang|sore|malam|subuh|dini hari|am|pm))?';
/** Time range such as 8-10, 20.00-21.30, jam 7 malam sampai 9. Minutes from midnight; end may pass 1440. */
const RANGE = `(?:\\b(?:jam|pukul|pkl|dari(?:\\s+jam)?|from|at)\\s*)?(?<![\\d/.])(\\d{1,2})(?:[.:](\\d{2}))?${PART}\\s*(?:-|–|sampai(?:\\s+jam)?|sampe(?:\\s+jam)?|s\\/d|sd|hingga|ke|to|until|till)\\s*(?:jam\\s*)?(\\d{1,2})(?:[.:](\\d{2}))?${PART}(?![\\d/])`;
export function takeRange(text: string): { from: number; to: number; rest: string } | null {
  const m = new RegExp(RANGE, 'i').exec(text); if (!m) return null;
  let h1 = +m[1], h2 = +m[4]; const m1 = +(m[2] ?? 0), m2 = +(m[5] ?? 0);
  if (h1 > 24 || h2 > 24 || m1 > 59 || m2 > 59) return null;
  h1 = part(h1, m[3] ?? (m[6] && h1 < 12 && /malam|sore|pm/i.test(m[6]) && h1 >= (h2 === 12 ? 0 : 1) && h1 < h2 ? m[6] : undefined)); h2 = part(h2, m[6] ?? (m[3] && h2 < 12 && part(h2, m[3]) > h1 ? m[3] : undefined));
  let from = h1 * 60 + m1, to = h2 * 60 + m2;
  if (from >= 1440) { from -= 1440; }
  if (to <= from) to += 1440;
  while (to - from > 1440) to -= 1440;
  return { from, to, rest: cut(text, m) };
}
/** Single clock time. Needs "jam", a separator or a day part so plain numbers stay in the title. */
export function takeTime(text: string): { at: number; rest: string } | null {
  let m = new RegExp(`\\b(?:jam|pukul|pkl|at)\\s*(\\d{1,2})(?:[.:](\\d{2}))?${PART}\\b`, 'i').exec(text)
    ?? new RegExp(`(?<![\\d.,/])(\\d{1,2})[.:]([0-5]\\d)${PART}(?![\\d.,]*\\d)`, 'i').exec(text);
  if (!m) m = /\b(\d{1,2})()\s*(pagi|siang|sore|malam|subuh|am|pm)\b/i.exec(text);
  if (!m || +m[1] > 24) return null;
  const at = (part(+m[1], m[3]) * 60 + +(m[2] || 0)) % 1440;
  return { at, rest: cut(text, m) };
}
export function takeDuration(text: string): { min: number; rest: string } | null {
  const m = /\b(?:selama\s+|for\s+|~)?(\d+(?:[.,]\d+)?)\s*(jam|j|menit|mnt|minutes?|mins?|m|hours?|hrs?|h)\b(?!\s*(?:pagi|siang|sore|malam))/i.exec(text);
  if (!m) return null;
  const n = parseFloat(m[1].replace(',', '.')), u = m[2].toLowerCase();
  const min = Math.round(/^[jh]/.test(u) ? n * 60 : n);
  return min > 0 && min <= 24 * 60 ? { min, rest: cut(text, m) } : null;
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
/** Best match of a name inside a sentence, longest name first. Returns the item and the text without it. */
export function takeName<T extends { name: string }>(text: string, items: T[], alias?: (t: T) => string[]): { item: T; rest: string } | null {
  let best: { item: T; at: number; len: number } | null = null;
  for (const item of items) for (const raw of [item.name, ...(alias?.(item) ?? [])]) {
    const n = raw.trim(); if (n.length < 2) continue;
    const m = new RegExp(`(?<![\\p{L}\\p{N}])${esc(n).replace(/\s+/g, '\\s+')}(?![\\p{L}\\p{N}])`, 'iu').exec(text);
    if (m && (!best || n.length > best.len)) best = { item, at: m.index, len: m[0].length };
  }
  return best ? { item: best.item, rest: clean(`${text.slice(0, best.at)} ${text.slice(best.at + best.len)}`) } : null;
}

// Money
export type TxGuess = { dir: 'out' | 'in' | 'move'; amt: number; wal?: string; to?: string; cat?: string; note: string; date: string };
type Named = { id: string; name: string };
type TxCtx = { wallets: Named[]; cats: (Named & { dir: string; words?: string[] })[]; past?: { note?: string; cat?: string; wal?: string; dir?: string }[]; base?: string; defWallet?: string };
export function parseTx(text: string, ctx: TxCtx): TxGuess | null {
  const base = ctx.base ?? today();
  let rest = ` ${text.trim()} `, amt = 0, found = false, plus = false;
  const sum = /(?<![\w.,])(?:rp\.?\s*)?\d[\d.,]*\s*(?:rb|ribu|k|jt|juta|mil)?(?:\s*[+x*×]\s*(?:rp\.?\s*)?\d[\d.,]*\s*(?:rb|ribu|k|jt|juta|mil)?)+(?![\w])/i.exec(rest);
  if (sum) { const v = parseSum(sum[0]); if (v) { amt = v; found = true; rest = cut(rest, sum); } }
  if (!found) {
    // units first, then dotted thousands, then any number of at least 500
    const res = [/(?<![\w.,])([+]?)(?:rp\.?\s*)?(\d[\d.,]*\s*(?:rb|ribu|k|jt|juta|mil(?:lion)?|thousand))(?!\w)/i, /(?<![\w.,])([+]?)(?:rp\.?\s*)(\d[\d.,]*)(?!\w)/i, /(?<![\w.,/-])([+]?)(\d{1,3}(?:[.,]\d{3})+)(?![\w/-])/, /(?<![\w.,/-])([+]?)(\d{3,9})(?![\w/-])/];
    for (const re of res) { const m = re.exec(rest); if (!m) continue; const v = parseAmount(m[2]); if (v && v >= 100) { amt = v; plus = m[1] === '+'; found = true; rest = cut(rest, m); break; } }
  }
  if (!found || amt <= 0) return null;
  const d = takeDate(rest, base, true); rest = d.rest;
  const low = ` ${norm(text)} `;
  const move = /\b(pindah(?:kan|in)?|transfer|tf|top ?up|isi saldo|tarik tunai|setor tunai|move|withdraw(?:al)?)\b/i.test(text);
  const alias = (w: Named) => { const n = w.name.toLowerCase(); return n.includes('cash') || n.includes('tunai') ? ['cash', 'tunai', 'dompet'] : n === 'shopeepay' ? ['spay', 'shopee pay'] : n === 'seabank' ? ['sea bank', 'sea'] : []; };
  let wal: string | undefined, to: string | undefined;
  if (move) {
    const fm = /\b(?:dari|from)\s+/i.exec(rest), tm = /\b(?:ke|to)\s+/i.exec(rest);
    const at = (i: number) => takeName(rest.slice(i, i + 40).split(/\s(?:dari|from|ke|to)\s/i)[0], ctx.wallets, alias); // only up to the other side
    const src = fm ? at(fm.index + fm[0].length) : null, dst = tm ? at(tm.index + tm[0].length) : null;
    const all = ctx.wallets.filter((w) => takeName(rest, [w], alias));
    wal = src?.item.id; to = dst?.item.id;
    if (!to) to = all.find((w) => w.id !== wal)?.id;
    if (!wal) wal = all.find((w) => w.id !== to)?.id ?? ctx.defWallet;
    if (/tarik tunai|withdraw/i.test(text)) { const c = ctx.wallets.find((w) => /cash|tunai/i.test(w.name)); if (c) { to = c.id; if (wal === c.id || !wal) wal = all.find((w) => w.id !== c.id)?.id ?? ctx.defWallet; } }
    if (to && wal && to !== wal) return { dir: 'move', amt, wal, to, note: '', date: d.date ?? base };
  }
  const w = takeName(rest, ctx.wallets, alias);
  if (w) { wal = w.item.id; rest = clean(w.rest.replace(/\b(pakai|pake|via|dari|lewat|pk|dr|ke|with|from|to|using|by|in)\s*$/i, '').replace(/\b(pakai|pake|via|lewat|using)\b/i, '')); }
  const income = plus || /\b(masuk|gajian|gaji|dapat|dapet|terima|diterima|pemasukan|refund|dibayar|honor|beasiswa|received?|salary|payday|income|earned|got paid|scholarship)\b/i.test(text);
  const dir = income ? 'in' : 'out';
  rest = clean(rest.replace(/\b(catat|tambah(?:kan)?|input|keluar|pengeluaran|beli|bayar|add|spent|expense|for)\b(?=\s)/i, (x) => (/beli|bayar/i.test(x) ? x : '')));
  const cats = ctx.cats.filter((c) => c.dir === dir);
  let cat: string | undefined, bestLen = 0;
  for (const c of cats) for (const k of [c.name, ...(c.words ?? [])]) { const n = norm(k); if (n.length > bestLen && low.includes(` ${n} `)) { cat = c.id; bestLen = n.length; } }
  const note = clean(rest);
  if (!cat && ctx.past && note) {
    const words = new Set(norm(note).split(' ').filter((x) => x.length > 2)); let top = 0;
    for (const p of ctx.past) { if (!p.cat || p.dir !== dir) continue; let s = 0; for (const x of norm(p.note ?? '').split(' ')) if (words.has(x)) s++; if (s > top) { top = s; cat = p.cat; wal ??= p.wal; } }
  }
  return { dir, amt, wal: wal ?? ctx.defWallet, cat, note: note.charAt(0).toUpperCase() + note.slice(1), date: d.date ?? base };
}

// Hours of a day
export type HourGuess = { cat: string; from: number; to: number };
type CatCtx = { id: string; name: string; code: string; words?: string[] };
export const CAT_WORDS: Record<string, string[]> = {
  S: ['sleep', 'slept', 'sleeping', 'tidur', 'bobo', 'ketiduran', 'tidur siang', 'turu', 'nap'], C: ['class', 'classes', 'lecture', 'college', 'lab', 'kuliah', 'kelas', 'ngampus', 'kampus', 'praktikum'], ST: ['study', 'studying', 'homework', 'coding', 'belajar', 'ngerjain tugas', 'nugas', 'tugas', 'ngoding', 'latihan soal'], AI: ['ai research', 'riset ai', 'ai', 'riset'],
  RB: ['reading', 'read', 'baca buku', 'membaca', 'baca'], WY: ['watching youtube', 'youtube', 'nonton yt', 'yt', 'nonton youtube'], H: ['hanging out', 'going out', 'main', 'nongkrong', 'jalan', 'jalan jalan', 'hang out', 'keluar'], CH: ['chill', 'chilling', 'relax', 'relaxing', 'rest', 'movie', 'santai', 'rebahan', 'nyantai', 'scroll', 'tiktok', 'nonton film', 'nonton', 'istirahat'],
  WO: ['workout', 'exercise', 'run', 'running', 'olahraga', 'gym', 'ngegym', 'nge gym', 'lari', 'jogging', 'calisthenics', 'kalistenik', 'futsal', 'renang'], G: ['group work', 'kerja kelompok', 'kerkel', 'kelompok', 'rapat kelompok'], ET: ['eat', 'eating', 'breakfast', 'lunch', 'dinner', 'cooking', 'makan', 'sarapan', 'masak', 'makan siang', 'makan malam', 'sahur', 'bukber'],
  GU: ['guitar', 'gitar', 'main gitar', 'gitaran'], P: ['pray', 'prayer', 'praying', 'sholat', 'solat', 'shalat', 'ngaji', 'tarawih', 'ibadah', 'doa', 'jumatan'], DT: ['deep talk', 'ngobrol', 'curhat', 'telponan', 'telpon'], ML: ['ml', 'mobile legend', 'mabar'], CL: ['cleaning', 'beres kamar', 'bersih kamar', 'beberes', 'bersih bersih', 'nyapu'],
  CS: ['shower', 'laundry', 'getting ready', 'mandi', 'cuci baju', 'nyuci', 'bersih diri', 'siap siap'], OT: ['commute', 'travel', 'trip', 'perjalanan', 'otw', 'di jalan', 'berangkat', 'pulang'], V: ['relawan', 'volunteer'], PR: ['proyek', 'project', 'projek'], CO: ['competition', 'contest', 'lomba', 'kompetisi'], W: ['work', 'working', 'kerja', 'shift', 'magang', 'internship'],
};
/** "tidur 22-5, kuliah 8-10 dan belajar 13.30-15" to hour ranges. Each piece needs one range and one known activity. */
/** "kuliah 8-10 belajar 10-12" without a comma: every range keeps the words on its own side. */
function byRange(p: string): string[] {
  const m = [...p.matchAll(new RegExp(RANGE, 'gi'))]; if (!m.length) return [p]; const out: string[] = [];
  if (!clean(p.slice(0, m[0].index))) m.forEach((x, i) => out.push(p.slice(x.index, m[i + 1]?.index)));
  else { let at = 0; for (const x of m) { const end = x.index + x[0].length; out.push(p.slice(at, end)); at = end; } const tail = p.slice(at); if (takeDuration(tail)) out.push(tail); else out[out.length - 1] += tail; }
  return out.map(clean).filter(Boolean);
}
export function parseHours(text: string, cats: CatCtx[]): { items: HourGuess[]; missed: string[] } {
  const pool = cats.map((c) => ({ ...c, name: c.name }));
  const alias = (c: CatCtx) => [...(CAT_WORDS[c.code] ?? []), ...(c.words ?? []), ...(c.code.length > 1 ? [c.code] : [])];
  const items: HourGuess[] = [], missed: string[] = [];
  const pieces = text.split(/[,;\n]+|\s+(?:terus|lalu|kemudian|abis itu|habis itu|trus|abistu|then)\s+|\s+(?:dan|and)\s+(?=[^,;]*\d)/i).map(clean).filter(Boolean).flatMap(byRange);
  let last = -1;
  for (const p of pieces) {
    const r = takeRange(p);
    const c = r && takeName(r.rest, pool, alias);
    if (r && c) { items.push({ cat: c.item.id, from: r.from, to: r.to }); last = r.to; continue; }
    // "belajar 2 jam" right after a known range continues from there
    const d = !r && last >= 0 ? takeDuration(p) : null, c2 = d && takeName(d.rest, pool, alias);
    if (d && c2) { items.push({ cat: c2.item.id, from: last % 1440, to: (last % 1440) + d.min }); last += d.min; continue; }
    if (/\d/.test(p)) missed.push(p);
  }
  return { items, missed };
}

// Tasks
export type Repeat = { t: 'day' | 'week' | 'month'; n: number; days?: number[] };
export type TaskGuess = { title: string; due?: string; at?: number; end?: number; est?: number; pri?: number; proj?: string; tags: string[]; rep?: Repeat };
export function parseTask(text: string, ctx: { projects: Named[]; base?: string }): TaskGuess {
  const base = ctx.base ?? today();
  let rest = text.trim(); const out: TaskGuess = { title: '', tags: [] };
  let m: RegExpExecArray | null;
  const quoted = /^"([^"]+)"(.*)$/.exec(rest); if (quoted) rest = quoted[2].trim();
  if ((m = /(?:^|\s)!([1-3])(?=\s|$)|(?:^|\s)(!{1,3})(?=\s|$)/.exec(rest))) { out.pri = m[1] ? 4 - +m[1] : m[2].length; rest = cut(rest, m); }
  else if ((m = /\b(penting banget|urgent|mendesak|asap)\b/i.exec(rest))) { out.pri = 3; rest = cut(rest, m); }
  while ((m = /(?:^|\s)#([\p{L}\p{N}_-]+)/u.exec(rest))) { const tag = m[1]; const p = ctx.projects.find((x) => norm(x.name).replace(/ /g, '') === norm(tag).replace(/ /g, '')) ?? ctx.projects.find((x) => norm(x.name).replace(/ /g, '').startsWith(norm(tag).replace(/ /g, '')) && tag.length > 2); if (p && !out.proj) out.proj = p.id; else out.tags.push(tag); rest = cut(rest, m); }
  if ((m = /(?:^|\s)@([\p{L}\p{N}_-]+)/u.exec(rest))) { const p = ctx.projects.find((x) => norm(x.name).replace(/ /g, '').startsWith(norm(m![1]).replace(/ /g, ''))); if (p) { out.proj = p.id; rest = cut(rest, m); } }
  if ((m = /\b(?:tiap|setiap)\s+(hari kerja|hari(?!\s+(?:senin|selasa|rabu|kamis|jumat|sabtu|minggu))|minggu|bulan|\d+\s+(?:hari|minggu|bulan))\b/i.exec(rest))) {
    const w = m[1].toLowerCase(), n = parseInt(w, 10) || 1;
    out.rep = w === 'hari kerja' ? { t: 'week', n: 1, days: [1, 2, 3, 4, 5] } : { t: /bulan/.test(w) ? 'month' : /minggu/.test(w) ? 'week' : 'day', n };
    rest = cut(rest, m); out.due = out.rep.days && !out.rep.days.includes(weekday(base)) ? nextRepeat({ due: base, rep: out.rep }, base) : base;
  } else if ((m = new RegExp(`\\b(?:tiap|setiap|every)\\s+(?:hari\\s+)?((?:${DAY_RE})(?:\\s*(?:,|dan|and|&)\\s*(?:${DAY_RE}))*)\\b`, 'i').exec(rest))) {
    const days = [...new Set(m[1].split(/\s*(?:,|dan|and|&)\s*/i).map((x) => DAYS[x.toLowerCase()]).filter((x) => x !== undefined))].sort();
    out.rep = { t: 'week', n: 1, days }; rest = cut(rest, m);
    out.due = days.includes(weekday(base)) ? base : nextRepeat({ due: base, rep: out.rep }, base);
  }
  if (!out.rep && (m = /\bevery\s*(weekday|day|week|month|(\d+)\s+(day|week|month)s)\b|\bdaily\b/i.exec(rest))) {
    const w = (m[3] ?? m[1] ?? 'day').toLowerCase(), n = +(m[2] ?? 1) || 1;
    out.rep = w === 'weekday' ? { t: 'week', n: 1, days: [1, 2, 3, 4, 5] } : { t: w as Repeat['t'], n };
    rest = cut(rest, m); out.due = out.rep.days && !out.rep.days.includes(weekday(base)) ? nextRepeat({ due: base, rep: out.rep }, base) : base;
  }
  const r = takeRange(rest);
  if (r) { out.at = r.from; out.end = r.to; out.est = r.to - r.from; rest = r.rest; }
  if (!r) { const e = /\b(?:selama\s+|for\s+|~|est(?:imasi)?\s*)(\d+(?:[.,]\d+)?)\s*(jam|j|menit|mnt|minutes?|mins?|m|hours?|hrs?|h)\b/i.exec(rest); if (e) { const d = takeDuration(e[0].replace(/^(?:est(?:imasi)?|~)\s*/i, '')); if (d) { out.est = d.min; rest = cut(rest, e); } } }
  const d = takeDate(rest, base); if (d.date) { out.due = d.date; rest = d.rest; }
  if (!r) { const t = takeTime(rest); if (t) { out.at = t.at; rest = t.rest; if (!out.due) out.due = base; } }
  if (r && !out.due) out.due = base;
  rest = clean(rest.replace(/\b(deadline|dl|tenggat|sebelum|paling lambat|pada|di hari|hari|due|by|before|on|at)\s*$/i, '').replace(/^\s*(tolong\s+)?(ingatkan|ingetin|catat|tambah(?:kan)?)\s+(?:saya\s+|aku\s+)?(?:tugas\s+|untuk\s+)?|^\s*(please\s+)?(remind me|add(?:\s+(?:a\s+)?task)?)\s+(?:to\s+)?/i, ''));
  rest = clean(rest.replace(/\b(deadline|dl|tenggat|paling lambat)\b/i, ''));
  out.title = clean(quoted ? quoted[1] : rest) || clean(text);
  out.title = out.title.charAt(0).toUpperCase() + out.title.slice(1);
  return out;
}
/** Next date after `after` for a repeating task. */
export function nextRepeat(t: { due?: string; rep: Repeat }, after = today()): string {
  const { rep } = t; let d = t.due ?? after; const n = Math.max(1, rep.n || 1);
  if (rep.days?.length) { for (let i = 1; i <= 7 * n + 7; i++) { const x = addDays(after > d ? after : d, i); if (rep.days.includes(weekday(x))) return x; } }
  for (let i = 0; i < 800; i++) {
    if (rep.t === 'month') { const y = +d.slice(0, 4), mo = +d.slice(5, 7) - 1 + n, day = +(t.due ?? d).slice(8, 10); let k = day, x: string | null = null; while (!x && k > 27) { x = makeDate(y + Math.floor(mo / 12), (mo % 12) + 1, k); k--; } d = x ?? makeDate(y + Math.floor(mo / 12), (mo % 12) + 1, Math.min(day, 28))!; }
    else d = addDays(d, rep.t === 'week' ? 7 * n : n);
    if (d > after) return d;
  }
  return addDays(after, 1);
}

/** What a sentence is about, so one box can serve every page. */
export function guessIntent(text: string): 'money' | 'hours' | 'task' | 'ask' {
  const t = text.trim();
  if (/\?\s*$/.test(t) || /^(apa|kenapa|mengapa|bagaimana|gimana|berapa|kapan|siapa|tolong|buatkan|susun|rangkum|jelaskan|bandingkan|coba|kasih saran|analisis|atur(?:kan)?|what|why|how|when|who|which|should i|do i|am i|did i|summarize|explain)\b/i.test(t)) return 'ask';
  if (/(?<!\w)(rp\.?\s*\d|\d[\d.,]*\s*(rb|ribu|k|jt|juta|mil(?:lion)?)\b)/i.test(t) || /\b(topup|top up|transfer|pindah saldo|tarik tunai)\b/i.test(t)) return 'money';
  return 'task';
}

/** The habit category a title belongs to, by name, code or everyday words. */
export const catOf = <T extends CatCtx>(title: string, cats: T[]): T | undefined => takeName(title, cats, (c) => [...(CAT_WORDS[c.code] ?? []), ...(c.words ?? []), ...(c.code.length > 1 ? [c.code] : [])])?.item;
