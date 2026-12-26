// All dates are plain local strings (YYYY-MM-DD). Arithmetic runs in UTC so daylight rules never shift a day.
export const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const pad = (n: number) => String(n).padStart(2, '0');
const utc = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +(s.slice(8, 10) || 1));
const fromUtc = (t: number) => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };

export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromUtc(utc(s)) === s;
export const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => isoOf(new Date());
export const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
export const addDays = (s: string, n: number) => fromUtc(utc(s) + n * 86_400_000);
export const diffDays = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 86_400_000);
export const weekday = (s: string) => new Date(utc(s)).getUTCDay();
export const startOfWeek = (s: string, first = 0) => addDays(s, -((weekday(s) - first + 7) % 7));
export const monthOf = (s: string) => s.slice(0, 7);
export const daysInMonth = (ym: string) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
export const addMonths = (ym: string, n: number) => { const t = +ym.slice(0, 4) * 12 + (+ym.slice(5, 7) - 1) + n; return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`; };
export const monthDays = (ym: string) => Array.from({ length: daysInMonth(ym) }, (_, i) => `${ym}-${pad(i + 1)}`);
export const makeDate = (y: number, m: number, d: number) => { const s = `${y}-${pad(m)}-${pad(d)}`; return isDate(s) ? s : null; };
export const range = (from: string, to: string) => { const out: string[] = []; for (let d = from; d <= to && out.length < 1500; d = addDays(d, 1)) out.push(d); return out; };

export const monthName = (ym: string, year = true) => `${MONTH_NAMES[+ym.slice(5, 7) - 1]}${year ? ` ${ym.slice(0, 4)}` : ''}`;
/** long: "Jumat, 25 Desember 2026" · mid: "Jum, 25 Des" · short: "25 Des" */
export function fmtDate(s: string, style: 'long' | 'mid' | 'short' = 'mid') {
  const d = +s.slice(8, 10), m = +s.slice(5, 7) - 1, w = weekday(s);
  if (style === 'long') return `${DAY_NAMES[w]}, ${d} ${MONTH_NAMES[m]} ${s.slice(0, 4)}`;
  if (style === 'mid') return `${DAY_SHORT[w]}, ${d} ${MONTH_SHORT[m]}`;
  return `${d} ${MONTH_SHORT[m]}`;
}
/** Relative day name when it is close, otherwise the short date. */
export function relDate(s: string, base = today()) {
  const n = diffDays(base, s);
  if (n === 0) return 'Hari ini';
  if (n === 1) return 'Besok';
  if (n === -1) return 'Kemarin';
  if (n > 1 && n < 7) return DAY_NAMES[weekday(s)];
  if (n < 0 && n > -31) return `${-n} hari lalu`;
  return s.slice(0, 4) === base.slice(0, 4) ? fmtDate(s, 'short') : `${fmtDate(s, 'short')} ${s.slice(0, 4)}`;
}
/** Minutes to clock text. Values past 24:00 wrap (25 * 60 is 01.00). */
export const clock = (min: number) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}.${pad(m % 60)}`; };
export const durText = (min: number) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h && m ? `${h} jam ${m} mnt` : h ? `${h} jam` : `${m} mnt`; };
