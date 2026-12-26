// Every record is a small document. The browser and the server use the same rules to change one.
type F = 's' | 'n' | 'b' | 'j' | 'm'; // text, number, yes/no, plain JSON, map merged key by key
import { L } from './lang.ts';
export type Scope = 'all' | 'habit' | 'money' | 'task';
type Spec = { scope: Scope; f: Record<string, F> };
export const KINDS = {
  set: { scope: 'all', f: { v: 'm' } },
  cat: { scope: 'habit', f: { name: 's', code: 's', color: 's', group: 's', sort: 'n', off: 'b', w: 'j', goal: 'n', gdir: 's', words: 'j' } },
  day: { scope: 'habit', f: { c: 'm', rate: 'n', hi: 's', jr: 's', m: 'm' } },
  metric: { scope: 'habit', f: { name: 's', type: 's', unit: 's', min: 'n', max: 'n', color: 's', sort: 'n', off: 'b' } },
  habit: { scope: 'habit', f: { name: 's', group: 's', color: 's', freq: 'j', target: 'n', unit: 's', sort: 'n', off: 'b', done: 'm', note: 's' } },
  dtpl: { scope: 'habit', f: { name: 's', c: 'm', sort: 'n' } },
  wallet: { scope: 'money', f: { name: 's', type: 's', color: 's', open: 'n', hold: 'n', note: 's', sort: 'n', off: 'b' } },
  tcat: { scope: 'money', f: { name: 's', dir: 's', color: 's', budget: 'n', group: 's', words: 'j', sort: 'n', off: 'b' } },
  tx: { scope: 'money', f: { date: 's', dir: 's', amt: 'n', wal: 's', to: 's', cat: 's', note: 's', debt: 's', bill: 's', goal: 's', past: 'b', made: 's' } },
  debt: { scope: 'money', f: { name: 's', type: 's', total: 'n', paid0: 'n', wal: 's', due: 's', per: 'n', cat: 's', note: 's', pri: 'b', sort: 'n', off: 'b', loan: 'b' } },
  bill: { scope: 'money', f: { name: 's', amt: 'n', wal: 's', cat: 's', every: 's', next: 's', note: 's', sort: 'n', off: 'b' } },
  goal: { scope: 'money', f: { name: 's', target: 'n', base: 'n', due: 's', color: 's', note: 's', sort: 'n', off: 'b' } },
  pline: { scope: 'money', f: { name: 's', type: 's', amt: 'n', from: 's', to: 's', sort: 'n' } },
  plan: { scope: 'money', f: { o: 'm', note: 's' } },
  block: { scope: 'task', f: { date: 's', start: 'n', dur: 'n', title: 's', color: 's', proj: 's', cat: 's', task: 's', place: 's', note: 's', ok: 'b', sort: 'n', arc: 'b', park: 's' } },
  week: { scope: 'task', f: { focus: 's', note: 's' } },
  wtpl: { scope: 'task', f: { name: 's', blocks: 'j', sort: 'n' } },
  proj: { scope: 'task', f: { name: 's', color: 's', group: 's', sort: 'n', off: 'b', cols: 'j' } },
  task: { scope: 'task', f: { title: 's', note: 's', proj: 's', col: 's', done: 's', due: 's', at: 'n', est: 'n', pri: 'n', up: 's', sort: 'n', rep: 'j', tags: 'j', made: 's', url: 's', arc: 'b' } },
} satisfies Record<string, Spec>;
export type Kind = keyof typeof KINDS;
export const KIND_LIST = Object.keys(KINDS) as Kind[];

export type Doc = Record<string, unknown>;
/** set merges fields (null clears one; map fields merge key by key). del removes the record. */
export type Op = { o: 'set'; k: Kind; i: string; v: Doc } | { o: 'del'; k: Kind; i: string };
export type Row = { k: Kind; i: string; d: Doc | null };

const ID = /^[\w:.-]{1,64}$/, KEY = /^[\w:.-]{1,64}$/;
const isMap = (v: unknown): v is Doc => !!v && typeof v === 'object' && !Array.isArray(v);
/** Returns a reason when an operation is not acceptable. */
export function badOp(op: unknown): string | null {
  const x = op as Op;
  if (!x || typeof x !== 'object' || !(x.k in KINDS)) return L('jenis data tidak dikenal', 'unknown kind of data');
  if (typeof x.i !== 'string' || !ID.test(x.i) || x.i === '__proto__') return L('id tidak valid', 'the id is not valid');
  if (x.o === 'del') return null;
  if (x.o !== 'set' || !isMap(x.v)) return L('isi perubahan tidak valid', 'the change is not valid');
  const f = KINDS[x.k].f as Record<string, F>;
  for (const [k, v] of Object.entries(x.v)) {
    const t = Object.hasOwn(f, k) ? f[k] : undefined;
    if (!t) return L(`kolom ${k.slice(0, 20)} tidak dikenal`, `field ${k.slice(0, 20)} is unknown`);
    if (v === null) continue;
    if (t === 's' && (typeof v !== 'string' || v.length > 20_000)) return L(`kolom ${k} harus teks`, `field ${k} must be text`);
    if (t === 'n' && (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1e13)) return L(`kolom ${k} harus angka`, `field ${k} must be a number`);
    if (t === 'b' && typeof v !== 'boolean') return L(`kolom ${k} harus ya atau tidak`, `field ${k} must be yes or no`);
    if (t === 'j' && JSON.stringify(v).length > 60_000) return L(`kolom ${k} terlalu besar`, `field ${k} is too large`);
    if (t === 'm') {
      if (!isMap(v)) return L(`kolom ${k} harus berupa peta`, `field ${k} must be a map`);
      for (const [mk, mv] of Object.entries(v)) {
        if (!KEY.test(mk) || mk === '__proto__') return L(`kunci ${mk.slice(0, 20)} tidak valid`, `key ${mk.slice(0, 20)} is not valid`);
        if (mv !== null && !['string', 'number', 'boolean'].includes(typeof mv) && JSON.stringify(mv).length > 4000) return L(`nilai ${mk} terlalu besar`, `value ${mk} is too large`);
      }
    }
  }
  return null;
}
export function applyOp(doc: Doc | undefined, op: Op): Doc | undefined {
  if (op.o === 'del') return undefined;
  const f = KINDS[op.k].f as Record<string, F>, out: Doc = { ...doc };
  for (const [k, v] of Object.entries(op.v)) {
    if (v === null) { delete out[k]; continue; }
    if (f[k] === 'm') {
      const map: Doc = { ...(out[k] as Doc | undefined) };
      for (const [mk, mv] of Object.entries(v as Doc)) if (mv === null) delete map[mk]; else map[mk] = mv;
      if (Object.keys(map).length) out[k] = map; else delete out[k];
    } else out[k] = v;
  }
  return out;
}
/** The operation that brings a document back to what it was before `op`. */
export function invertOp(before: Doc | undefined, op: Op): Op {
  if (!before) return { o: 'del', k: op.k, i: op.i };
  if (op.o === 'del') return { o: 'set', k: op.k, i: op.i, v: before };
  const f = KINDS[op.k].f as Record<string, F>, v: Doc = {};
  for (const [k, nv] of Object.entries(op.v)) {
    const old = before[k];
    if (f[k] === 'm' && nv !== null) { const m: Doc = {}; for (const mk of Object.keys(nv as Doc)) m[mk] = (old as Doc | undefined)?.[mk] ?? null; v[k] = m; }
    else v[k] = old === undefined ? null : old;
  }
  return { o: 'set', k: op.k, i: op.i, v };
}
export const newId = () => { const a = new Uint8Array(9); crypto.getRandomValues(a); return Array.from(a, (b) => (b % 36).toString(36)).join('') + (Date.now() % 46656).toString(36); };
