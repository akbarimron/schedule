// node scripts/import.ts <file.json> [--over]
// Loads a file from the export in Setelan. Records that already exist are kept unless --over is given.
import fs from 'node:fs';
import { badOp, type Op, type Row } from '../shared/schema.ts';
const [file, flag] = process.argv.slice(2); if (!file) { console.error('Usage: node scripts/import.ts <file.json> [--over]'); process.exit(1); }
const { rows } = JSON.parse(fs.readFileSync(file, 'utf8')) as { rows: Row[] }, { applyOps, docOf } = await import('../server/db.ts');
const ops: Op[] = [], count: Record<string, number> = {}; let kept = 0;
for (const r of rows) {
  if (!r.d) continue; const op: Op = { o: 'set', k: r.k, i: r.i, v: r.d }, why = badOp(op); if (why) { console.error(`${r.k} ${r.i}: ${why}`); process.exitCode = 1; continue; }
  const have = docOf(r.k, r.i); if (have && flag !== '--over') { kept++; continue; } if (have) ops.push({ o: 'del', k: r.k, i: r.i }); ops.push(op); count[r.k] = (count[r.k] ?? 0) + 1;
}
if (process.exitCode) { console.error('Nothing was saved.'); process.exit(1); }
const r = applyOps(ops, { src: 'impor', scopes: null }); console.log('saved', count, 'already there', kept, 'refused', r.bad.length);
