import { L } from './lang.ts';
const group = (n: number) => String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, L('.', ','));
/** A decimal number with the comma or point of the language. */
export const dec = (n: number | string) => String(n).replace('.', L(',', '.'));
export const num = (n: number) => `${n < 0 ? '-' : ''}${group(n)}`;
export const rp = (n: number) => `${n < 0 ? '-' : ''}Rp ${group(n)}`;
/** Compact amount for chart labels and tight cells: 25 rb, 1,4 jt. */
export function rpShort(n: number) {
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  const f = (x: number) => (x >= 100 ? String(Math.round(x)) : dec(Math.round(x * 10) / 10));
  if (a >= 999_500_000) return `${s}${f(a / 1e9)}${L(' M', 'bn')}`;
  if (a >= 999_500) return `${s}${f(a / 1e6)}${L(' jt', 'm')}`;
  if (a >= 1000) return `${s}${f(a / 1000)}${L(' rb', 'k')}`;
  return `${s}${Math.round(a)}`;
}

const UNIT: Record<string, number> = { rb: 1e3, ribu: 1e3, k: 1e3, jt: 1e6, juta: 1e6, m: 1e6, mil: 1e6, million: 1e6, thousand: 1e3 };
/** One amount such as 25rb, 25.000, 1,5jt, 12k, Rp50000. Returns null when the token is not money. */
export function parseAmount(raw: string): number | null {
  const m = /^(?:rp\.?\s*)?(\d[\d.,]*)\s*(rb|ribu|k|jt|juta|m|mil|million|thousand)?$/i.exec(raw.trim());
  if (!m) return null;
  let digits = m[1].replace(/[.,]$/, '');
  const unit = m[2]?.toLowerCase();
  let value: number;
  if (unit) value = parseFloat(/[.,]\d{3}(?:\D|$)/.test(digits) && !/[.,]\d{1,2}$/.test(digits) ? digits.replace(/[.,]/g, '') : digits.replace(',', '.')) * UNIT[unit];
  else {
    if (/^\d{1,3}([.,]\d{3})+$/.test(digits)) digits = digits.replace(/[.,]/g, '');
    value = parseFloat(digits.replace(',', '.'));
  }
  return Number.isFinite(value) ? Math.round(value) : null;
}
/** Small calculator for amount fields: 7000+5000, 3x15rb, 100rb-20rb. */
export function parseSum(raw: string): number | null {
  const s = raw.toLowerCase().replace(/rp\.?/g, '').replace(/\s*([+\-*x×/:])\s*/g, '$1').trim();
  if (!s || !/^[\d.,a-z+\-*×/:\s]+$/.test(s)) return null;
  const parts = s.split(/([+\-])/).filter(Boolean);
  let total = 0, sign = 1, seen = false;
  for (const p of parts) {
    if (p === '+') { sign = 1; continue; }
    if (p === '-') { sign = -1; continue; }
    let prod: number | null = null, op = '*';
    for (const f of p.split(/([x*×/:])/).filter(Boolean)) {
      if (/^[x*×/:]$/.test(f)) { op = f; continue; }
      const v = parseAmount(f); if (v === null) return null;
      prod = prod === null ? v : op === '/' || op === ':' ? prod / v : prod * v;
    }
    if (prod === null || !Number.isFinite(prod)) return null;
    total += sign * prod; seen = true;
  }
  return seen ? Math.round(total) : null;
}
