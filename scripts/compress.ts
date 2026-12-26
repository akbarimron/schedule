// After the build: fill in the service worker file list, then pre-compress everything.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const root = path.resolve(import.meta.dirname, '..'), dist = path.join(root, 'dist');
const all = fs.readdirSync(dist, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !/\.(br|gz)$/.test(e.name)).map((e) => path.join(e.parentPath, e.name));
const rel = (f: string) => '/' + path.relative(dist, f).split(path.sep).join('/');
const shell = all.map(rel).filter((f) => f.startsWith('/_assets/') && !f.includes('/vendor/') && !/icon-/.test(f) && (!/\.woff2$/.test(f) || /outfit-latin-wght/.test(f)));
const sw = path.join(dist, 'sw.js'), id = crypto.createHash('sha256').update(shell.join()).digest('hex').slice(0, 10);
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace("'__BUILD__'", JSON.stringify(id)).replace("['__FILES__']", JSON.stringify(shell)));
let raw = 0, br = 0;
for (const f of all) {
  if (!/\.(js|css|svg|json|html|webmanifest)$/.test(f)) continue;
  const b = fs.readFileSync(f), c = zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } });
  fs.writeFileSync(f + '.br', c); fs.writeFileSync(f + '.gz', zlib.gzipSync(b, { level: 9 })); raw += b.length; br += c.length;
  if (/\.(js|css)$/.test(f) && !f.includes('vendor')) console.log(String(Math.round(c.length / 102.4) / 10).padStart(7), 'KB', path.basename(f));
}
console.log(`total ${Math.round(raw / 1024)} KB, setelah brotli ${Math.round(br / 1024)} KB`);
