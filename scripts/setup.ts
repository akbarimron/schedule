// npm run setup: makes the one account of this app in data/auth.json.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { cfg } from '../server/config.ts';
const io = readline.createInterface({ input: process.stdin, output: process.stdout }), lines = io[Symbol.asyncIterator]();
const ask = async (q: string) => { process.stdout.write(q); const l = await lines.next(); if (l.done) { console.error('\nDibatalkan.'); process.exit(1); } return l.value; };
if (fs.existsSync(cfg.authFile) && (await ask('Akun sudah ada. Ganti dengan yang baru? (ya/tidak) ')).trim().toLowerCase() !== 'ya') { io.close(); process.exit(0); }
let user = '', pass = '';
while (!user) user = (await ask('Nama masuk: ')).trim();
while (pass.length < 8) pass = await ask('Kata sandi, paling sedikit 8 huruf (terlihat saat diketik): ');
io.close();
const salt = crypto.randomBytes(16), B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', totp = [...crypto.randomBytes(32)].map((b) => B32[b & 31]).join('');
const hash = crypto.scryptSync(pass.slice(0, 256).normalize('NFKC'), salt, 64, { N: 1 << 15, r: 8, p: 1, maxmem: 64 << 20 });
fs.mkdirSync(path.dirname(cfg.authFile), { recursive: true, mode: 0o700 });
fs.writeFileSync(cfg.authFile, JSON.stringify({ user, salt: salt.toString('base64'), hash: hash.toString('base64'), totp }), { mode: 0o600 });
console.log(`\nAkun dibuat. Tambahkan kunci ini ke aplikasi autentikator (pilih masukkan kunci manual, berbasis waktu):\n\n  ${totp.match(/.{4}/g)!.join(' ')}\n\nLalu jalankan: npm start`);
