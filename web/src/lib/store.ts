// Local first: every page reads from memory, every change shows at once, and the server is told afterwards.
import { useCallback, useSyncExternalStore } from 'react';
import { applyOp, invertOp, KIND_LIST, newId, type Doc, type Kind, type Op, type Row } from '../../../shared/schema.ts';
import type { DocOf } from '../../../shared/types.ts';
import { ApiError, api } from './api.ts';
import { site } from './env.ts';

type Batch = { id: string; ops: Op[] };
type Table = { map: Map<string, Doc>; list: unknown[] | null; one: Map<string, unknown>; subs: Set<() => void> };
const tables = Object.fromEntries(KIND_LIST.map((k) => [k, { map: new Map(), list: null, one: new Map(), subs: new Set() }])) as unknown as Record<Kind, Table>;
const client = newId();
let outbox: Batch[] = [], rev = 0, flushing = false, retry = 0, timer = 0;

export type Status = { ready: boolean; state: 'ok' | 'saving' | 'offline' | 'login'; pending: number; error?: string };
let status: Status = { ready: false, state: 'ok', pending: 0 }; const statusSubs = new Set<() => void>();
const setStatus = (s: Partial<Status>) => { status = { ...status, ...s, pending: outbox.length }; for (const f of statusSubs) f(); };
export const useStatus = () => useSyncExternalStore((f) => { statusSubs.add(f); return () => statusSubs.delete(f); }, () => status);

// IndexedDB
let idb: IDBDatabase | null = null; const dirty = new Set<string>(); let writeAt = 0;
const openDb = () => new Promise<IDBDatabase | null>((ok) => { try { const r = indexedDB.open(`sched-${site}`, 1); r.onupgradeneeded = () => { r.result.createObjectStore('rows'); r.result.createObjectStore('meta'); }; r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } });
const readAll = (store: string) => new Promise<[IDBValidKey, unknown][]>((ok) => { if (!idb) return ok([]); const t = idb.transaction(store).objectStore(store), k = t.getAllKeys(), v = t.getAll(); v.onsuccess = () => ok(k.result.map((x, i) => [x, v.result[i]])); v.onerror = () => ok([]); });
function save(now = false) {
  if (!idb || (writeAt && !now)) return; clearTimeout(writeAt); writeAt = 0;
  const write = () => {
    writeAt = 0; const t = idb!.transaction(['rows', 'meta'], 'readwrite'), rows = t.objectStore('rows'), m = t.objectStore('meta');
    for (const key of dirty) { const n = key.indexOf('/'), d = tables[key.slice(0, n) as Kind].map.get(key.slice(n + 1)); if (d) rows.put(d, key); else rows.delete(key); }
    dirty.clear(); m.put(rev, 'rev'); m.put(outbox, 'outbox');
  };
  if (now) write(); else writeAt = window.setTimeout(write, 120);
}
const put = (k: Kind, i: string, d: Doc | undefined | null) => { const t = tables[k]; if (d) t.map.set(i, d); else t.map.delete(i); t.list = null; t.one.delete(i); dirty.add(`${k}/${i}`); return t; };
const wake = (set: Set<Table>) => { for (const t of set) for (const f of t.subs) f(); };

// Reading
const EMPTY: unknown[] = [];
const snapshot = (k: Kind) => { const t = tables[k]; if (!t.list) t.list = t.map.size ? [...t.map].map(([id, d]) => (t.one.get(id) ?? (t.one.set(id, { ...d, id }), t.one.get(id)))).sort((a, b) => ((a as { sort?: number }).sort ?? 1e9) - ((b as { sort?: number }).sort ?? 1e9)) : EMPTY; return t.list; };
export const all = <K extends Kind>(k: K) => snapshot(k) as DocOf[K][];
export const one = <K extends Kind>(k: K, id: string): DocOf[K] | undefined => { const t = tables[k], d = t.map.get(id); if (!d) return undefined; if (!t.one.has(id)) t.one.set(id, { ...d, id }); return t.one.get(id) as DocOf[K]; };
export function useAll<K extends Kind>(k: K) { return useSyncExternalStore(useCallback((f: () => void) => { tables[k].subs.add(f); return () => { tables[k].subs.delete(f); }; }, [k]), () => all(k)); }
export function useOne<K extends Kind>(k: K, id: string) { return useSyncExternalStore(useCallback((f: () => void) => { tables[k].subs.add(f); return () => { tables[k].subs.delete(f); }; }, [k]), () => one(k, id)); }
export function useSetting<T>(key: string, fallback: T): [T, (v: T) => void] {
  const s = useOne('set', 'ui'), v = s?.v?.[key]; return [(v === undefined ? fallback : v) as T, (x: T) => act([{ o: 'set', k: 'set', i: 'ui', v: { v: { [key]: x as unknown } } }])];
}
export const setting = <T,>(key: string, fallback: T) => (one('set', 'ui')?.v?.[key] ?? fallback) as T;

// Changing
type Undo = { label: string; back: Op[]; again: Op[] };
const undoStack: Undo[] = [], redoStack: Undo[] = [];
type Notice = { id: string; text: string; undo?: boolean; tone?: 'error' };
let notices: Notice[] = []; const noticeSubs = new Set<() => void>();
const setNotices = (n: Notice[]) => { notices = n; for (const f of noticeSubs) f(); };
export const useNotices = () => useSyncExternalStore((f) => { noticeSubs.add(f); return () => noticeSubs.delete(f); }, () => notices);
export const dismiss = (id: string) => setNotices(notices.filter((n) => n.id !== id));
export function notify(text: string, o: { undo?: boolean; tone?: 'error' } = {}) { const n = { id: newId(), text, ...o }; setNotices([...notices.filter((x) => !x.undo || !o.undo).slice(-1), n]); window.setTimeout(() => dismiss(n.id), o.tone === 'error' ? 9000 : 6000); }

function local(ops: Op[]): Op[] {
  const back: Op[] = [], seen = new Set<Table>();
  for (const op of ops) { const b = tables[op.k].map.get(op.i); back.unshift(invertOp(b, op)); seen.add(put(op.k, op.i, applyOp(b, op))); }
  wake(seen); return back;
}
const send = (ops: Op[]) => { const last = outbox.at(-1); if (last && outbox.length > 1 && last.ops.length + ops.length < 200) last.ops.push(...ops); else outbox.push({ id: newId(), ops: [...ops] }); save(true); void flush(); }; // written at once: a page closed right after a change must not lose it
/** Applies a change. With a label it can be undone from the notice or with Ctrl Z. */
export function act(ops: Op[], label?: string, quiet = false) {
  if (!ops.length) return; const back = local(ops); send(ops);
  if (label) { undoStack.push({ label, back, again: ops }); if (undoStack.length > 80) undoStack.shift(); redoStack.length = 0; if (!quiet) notify(label, { undo: true }); }
}
export function undo() { const u = undoStack.pop(); if (!u) return false; const again = local(u.back); send(u.back); redoStack.push({ label: u.label, back: u.back, again }); setNotices(notices.filter((n) => !n.undo)); notify(`Dibatalkan: ${u.label}`); return true; }
export function redo() { const u = redoStack.pop(); if (!u) return false; const back = local(u.again); send(u.again); undoStack.push({ label: u.label, back, again: u.again }); notify(`Diulang: ${u.label}`); return true; }
export const set = <K extends Kind>(k: K, i: string, v: { [P in keyof Omit<DocOf[K], 'id'>]?: DocOf[K][P] | null }): Op => ({ o: 'set', k, i, v: v as Doc });
export const del = (k: Kind, i: string): Op => ({ o: 'del', k, i });
/** Trades places with the neighbour shown on screen, and leaves the order of everything else alone. */
export function trade(k: 'cat' | 'metric' | 'wallet' | 'tcat', shown: { id: string }[], i: number, by: number) {
  const other = shown[i + by]; if (!other) return; const n: { id: string; sort?: number }[] = [...all(k)], a = n.findIndex((x) => x.id === shown[i].id), b = n.findIndex((x) => x.id === other.id); [n[a], n[b]] = [n[b], n[a]];
  act(n.flatMap((x, s) => (x.sort === s ? [] : [set(k, x.id, { sort: s })])), 'Urutan diubah', true);
}

// Talking to the server
function merge(rows: Row[]) {
  const seen = new Set<Table>(), waiting = new Map<string, Op[]>();
  for (const b of outbox) for (const op of b.ops) { const key = `${op.k}/${op.i}`; waiting.set(key, [...(waiting.get(key) ?? []), op]); }
  for (const r of rows) { if (!tables[r.k]) continue; let d: Doc | undefined = r.d ?? undefined; for (const op of waiting.get(`${r.k}/${r.i}`) ?? []) d = applyOp(d, op); seen.add(put(r.k, r.i, d)); }
  wake(seen);
}
export async function pull() {
  try {
    const from = rev, r = await api<{ rev: number; rows: Row[] }>(`sync?since=${from}`);
    if (r.rev < from) { rev = 0; await pull(); return; } // the server went back to an older copy
    if (!from) { const keep = new Set(r.rows.map((x) => `${x.k}/${x.i}`)); for (const b of outbox) for (const op of b.ops) keep.add(`${op.k}/${op.i}`); const gone = new Set<Table>(); for (const k of KIND_LIST) for (const i of [...tables[k].map.keys()]) if (!keep.has(`${k}/${i}`)) gone.add(put(k, i, null)); wake(gone); }
    if (r.rows.length) merge(r.rows); rev = Math.max(rev, r.rev); save(); if (status.state !== 'saving') setStatus({ state: outbox.length ? status.state : 'ok', error: undefined });
  } catch (e) { setStatus({ state: (e as ApiError).status === 401 ? 'login' : 'offline', error: (e as Error).message }); throw e; }
}
async function flush() {
  if (flushing || !outbox.length) return; flushing = true; clearTimeout(timer); setStatus({ state: 'saving' });
  try {
    while (outbox.length) {
      const b = outbox[0], r = await api<{ rev: number; bad: { n: number; why: string }[] }>('ops', { ...b, client });
      outbox.shift(); if (r.bad.length) { notify(`Sebagian tidak tersimpan: ${r.bad[0].why}.`, { tone: 'error' }); rev = 0; }
      save();
    }
    retry = 0; flushing = false; setStatus({ state: 'ok', error: undefined }); await pull().catch(() => undefined);
  } catch (e) {
    flushing = false; const s = (e as ApiError).status;
    if (s === 401) { setStatus({ state: 'login' }); return; }
    if (s === 400 || s === 413) { outbox.shift(); save(); rev = 0; notify((e as Error).message, { tone: 'error' }); void flush(); return; }
    setStatus({ state: 'offline', error: (e as Error).message }); timer = window.setTimeout(() => void flush(), Math.min(60_000, 2000 * 2 ** retry++));
  }
}
let live: EventSource | null = null;
function listen() {
  live?.close(); live = new EventSource(`/_api/live?client=${client}`);
  live.onmessage = (e) => { if (Number(e.data) > rev) void pull().catch(() => undefined); };
  live.onopen = () => { if (outbox.length) void flush(); };
}
export async function boot(): Promise<boolean> {
  idb = await openDb();
  for (const [key, d] of await readAll('rows')) { const n = String(key).indexOf('/'), t = tables[String(key).slice(0, n) as Kind]; if (t) t.map.set(String(key).slice(n + 1), d as Doc); }
  const m = Object.fromEntries((await readAll('meta')).map(([k, v]) => [String(k), v])); rev = Number(m.rev ?? 0); outbox = (m.outbox as Batch[] | undefined) ?? [];
  const had = rev > 0; if (had) setStatus({ ready: true }); const go = pull().then(() => true, (e: ApiError) => e.status !== 401);
  if (had) { void go.then((ok) => { if (ok) { void flush(); listen(); } }); return true; }
  const ok = await go; setStatus({ ready: ok }); if (ok) { void flush(); listen(); } return ok;
}
export async function wipe() { live?.close(); idb?.close(); await new Promise<void>((ok) => { const r = indexedDB.deleteDatabase(`sched-${site}`); r.onsuccess = r.onerror = r.onblocked = () => ok(); }); }
addEventListener('online', () => { retry = 0; void flush(); void pull().catch(() => undefined); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && status.ready && status.state !== 'login') { void pull().catch(() => undefined); if (live?.readyState === 2) listen(); } });
export const pendingCount = () => outbox.length;
export const refreshAll = () => { rev = 0; return pull(); };
