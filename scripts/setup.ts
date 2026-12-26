// npm run setup: makes the one account of this app in data/auth.json.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { cfg } from '../server/config.ts';
const io = readline.createInterface({ input: process.stdin, output: process.stdout }), lines = io[Symbol.asyncIterator]();
const ask = async (q: string) => { process.stdout.write(q); const l = await lines.next(); if (l.done) { console.error('\nCancelled.'); process.exit(1); } return l.value; };
if (fs.existsSync(cfg.authFile) && (await ask('An account already exists. Replace it? (yes/no) ')).trim().toLowerCase() !== 'yes') { io.close(); process.exit(0); }
let user = '', pass = '';
while (!user) user = (await ask('Name to sign in with: ')).trim();
while (pass.length < 8) pass = await ask('Password, at least 8 characters (visible while you type): ');
io.close();
const salt = crypto.randomBytes(16), B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', totp = [...crypto.randomBytes(32)].map((b) => B32[b & 31]).join('');
const hash = crypto.scryptSync(pass.slice(0, 256).normalize('NFKC'), salt, 64, { N: 1 << 15, r: 8, p: 1, maxmem: 64 << 20 });
fs.mkdirSync(path.dirname(cfg.authFile), { recursive: true, mode: 0o700 });
fs.writeFileSync(cfg.authFile, JSON.stringify({ user, salt: salt.toString('base64'), hash: hash.toString('base64'), totp }), { mode: 0o600 });
console.log(`\nAccount created. Add this key to your authenticator app (choose manual entry, time based):\n\n  ${totp.match(/.{4}/g)!.join(' ')}\n\nThen run: npm run build, and npm start`);
