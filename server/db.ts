import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { L } from '../shared/lang.ts';
import { applyOp, badOp, KINDS, type Doc, type Kind, type Op, type Row, type Scope } from '../shared/schema.ts';
import { cfg } from './config.ts';

fs.mkdirSync(cfg.dataDir, { recursive: true, mode: 0o700 });
export const db = new DatabaseSync(path.join(cfg.dataDir, 'schedule.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=4000; PRAGMA cache_size=-8000;
CREATE TABLE IF NOT EXISTS rows(k TEXT NOT NULL, i TEXT NOT NULL, d TEXT, rev INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(k,i)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS rows_rev ON rows(rev);
CREATE TABLE IF NOT EXISTS history(n INTEGER PRIMARY KEY, k TEXT NOT NULL, i TEXT NOT NULL, d TEXT, at INTEGER NOT NULL, src TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS history_row ON history(k,i,n);
CREATE TABLE IF NOT EXISTS batches(id TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS sessions(h TEXT PRIMARY KEY, user TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL, expires INTEGER NOT NULL, ip TEXT, ua TEXT, host TEXT) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID;`);
fs.chmodSync(path.join(cfg.dataDir, 'schedule.db'), 0o600);

const q = {
  get: db.prepare('SELECT d FROM rows WHERE k=? AND i=?'), put: db.prepare('INSERT INTO rows(k,i,d,rev,at) VALUES(?,?,?,?,?) ON CONFLICT(k,i) DO UPDATE SET d=excluded.d, rev=excluded.rev, at=excluded.at'),
  max: db.prepare('SELECT COALESCE(MAX(rev),0) r FROM rows'), since: db.prepare('SELECT k,i,d FROM rows WHERE rev>? ORDER BY rev'), kind: db.prepare('SELECT i,d FROM rows WHERE k=? AND d IS NOT NULL'),
  hist: db.prepare('INSERT INTO history(k,i,d,at,src) VALUES(?,?,?,?,?)'), seenBatch: db.prepare('SELECT 1 FROM batches WHERE id=?'), addBatch: db.prepare('INSERT OR IGNORE INTO batches(id,at) VALUES(?,?)'),
  mget: db.prepare('SELECT v FROM meta WHERE k=?'), mset: db.prepare('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v'),
};
export const meta = { get: (k: string) => (q.mget.get(k) as { v: string } | undefined)?.v, set: (k: string, v: string) => void q.mset.run(k, v) };
export const rev = () => (q.max.get() as { r: number }).r;
export const docOf = (k: Kind, i: string) => { const r = q.get.get(k, i) as { d: string | null } | undefined; return r?.d ? (JSON.parse(r.d) as Doc) : undefined; };
export const allOf = <T>(k: Kind) => (q.kind.all(k) as { i: string; d: string }[]).map((r) => ({ id: r.i, ...JSON.parse(r.d) }) as T);

const listeners = new Set<(rev: number, from?: string) => void>();
export const onChange = (f: (rev: number, from?: string) => void) => { listeners.add(f); return () => listeners.delete(f); };
export const allowed = (k: Kind, scopes: Scope[] | null) => !scopes || KINDS[k].scope === 'all' || scopes.includes(KINDS[k].scope);

export function applyOps(ops: Op[], o: { src: string; scopes: Scope[] | null; batch?: string; client?: string }) {
  const bad: { n: number; why: string }[] = [], now = Date.now(); let changed = 0;
  db.exec('BEGIN IMMEDIATE');
  try {
    if (o.batch && q.seenBatch.get(o.batch)) { db.exec('ROLLBACK'); return { rev: rev(), bad }; }
    let r = rev();
    ops.forEach((op, n) => {
      const why = badOp(op) ?? (allowed(op.k, o.scopes) ? null : L('jenis data ini tidak tersedia di alamat ini', 'this kind of data is not available at this address'));
      if (why) { bad.push({ n, why }); return; }
      const before = docOf(op.k, op.i), after = applyOp(before, op);
      const a = before ? JSON.stringify(before) : null, b = after ? JSON.stringify(after) : null;
      if (a === b) return;
      if (b && b.length > 400_000) { bad.push({ n, why: L('isi terlalu besar', 'the content is too large') }); return; }
      q.hist.run(op.k, op.i, a, now, o.src); q.put.run(op.k, op.i, b, ++r, now); changed++;
    });
    if (o.batch) q.addBatch.run(o.batch, now);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  const at = rev(); if (changed) for (const f of listeners) f(at, o.client);
  return { rev: at, bad };
}
export function since(from: number, scopes: Scope[] | null): { rev: number; rows: Row[] } {
  const rows = (q.since.all(from) as { k: Kind; i: string; d: string | null }[]).filter((x) => x.k in KINDS && allowed(x.k, scopes) && (from > 0 || x.d !== null)).map((x) => ({ k: x.k, i: x.i, d: x.d ? (JSON.parse(x.d) as Doc) : null }));
  return { rev: rev(), rows };
}
export const historyOf = (k: Kind, i: string) => (db.prepare('SELECT n,d,at,src FROM history WHERE k=? AND i=? ORDER BY n DESC LIMIT 40').all(k, i) as { n: number; d: string | null; at: number; src: string }[]).map((x) => ({ ...x, d: x.d ? JSON.parse(x.d) : null }));

/** One copy of the database per day, fourteen days kept. */
export function backup() {
  const dir = path.join(cfg.dataDir, 'backup'), day = new Date().toLocaleDateString('sv-SE'), file = path.join(dir, `schedule-${day}.db`);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(file)) { db.prepare('VACUUM INTO ?').run(file); fs.chmodSync(file, 0o600); }
  for (const f of fs.readdirSync(dir).filter((x) => /^schedule-\d{4}-\d{2}-\d{2}\.db$/.test(x)).sort().slice(0, -14)) fs.rmSync(path.join(dir, f));
  const old = Date.now() - 120 * 86_400_000;
  db.prepare('DELETE FROM history WHERE at<?').run(old); db.prepare('DELETE FROM batches WHERE at<?').run(Date.now() - 30 * 86_400_000); db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());
  return file;
}
