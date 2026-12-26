import crypto from 'node:crypto';
import fs from 'node:fs';
import { cfg } from './config.ts';
import { db, meta } from './db.ts';
import { cookies, HttpError, type Ctx } from './http.ts';

// One person signs in with a password and an authenticator code. auth.json is made by `npm run setup`.
type AuthFile = { user: string; salt: string; hash: string; totp: string };
const readAuth = (): AuthFile | null => { try { const a = JSON.parse(fs.readFileSync(cfg.authFile, 'utf8')) as AuthFile; return a.hash && a.salt && a.totp && a.user ? a : null; } catch { return null; } };
const COOKIE = cfg.insecure ? 'sched' : '__Host-sched', DAYS = 90, LIFE = DAYS * 86_400_000;
const LOCK_FAILS = 5, LOCK_MS = 15 * 60_000, GLOBAL_PER_MIN = 30, B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const eq = (a: Buffer, b: Buffer) => a.length === b.length && crypto.timingSafeEqual(a, b);
const scrypt = (pass: string, salt: Buffer) => new Promise<Buffer>((ok, no) => crypto.scrypt(pass.slice(0, 256).normalize('NFKC'), salt, 64, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));

function base32(s: string) {
  let bits = 0, val = 0; const out: number[] = [];
  for (const c of s.replace(/[\s=]/g, '').toUpperCase()) { const i = B32.indexOf(c); if (i < 0) throw new Error('kunci kode tidak valid'); val = (val << 5) | i; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
export function totp(secret: string, step: number) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', base32(secret)).update(msg).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
function checkCode(secret: string, code: string) {
  const c = code.replace(/\s+/g, ''); if (!/^\d{6}$/.test(c)) return false;
  const now = Math.floor(Date.now() / 30_000), last = Number(meta.get('totp') ?? 0);
  for (const d of [0, -1, 1]) if (now + d > last && eq(Buffer.from(totp(secret, now + d)), Buffer.from(c))) { meta.set('totp', String(now + d)); return true; }
  return false;
}

const fails = new Map<string, { n: number; until: number }>(); let recent: number[] = [], queue: Promise<unknown> = Promise.resolve();
const qs = { add: db.prepare('INSERT INTO sessions(h,user,created,seen,expires,ip,ua,host) VALUES(?,?,?,?,?,?,?,?)'), get: db.prepare('SELECT * FROM sessions WHERE h=? AND expires>?'), touch: db.prepare('UPDATE sessions SET seen=?, expires=?, ip=? WHERE h=?'), del: db.prepare('DELETE FROM sessions WHERE h=?'), list: db.prepare('SELECT * FROM sessions WHERE expires>? ORDER BY seen DESC') };
type Session = { h: string; user: string; created: number; seen: number; expires: number; ip: string; ua: string; host: string };
const cookie = (v: string, age: number) => `${COOKIE}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${cfg.insecure ? '' : '; Secure'}`;
function open(c: Ctx, user: string) {
  const token = crypto.randomBytes(32).toString('base64url'), now = Date.now();
  qs.add.run(sha(token), user, now, now, now + LIFE, c.ip, String(c.req.headers['user-agent'] ?? '').slice(0, 200), c.site);
  return cookie(token, LIFE / 1000);
}
export function login(c: Ctx, body: { user?: unknown; pass?: unknown; code?: unknown }) {
  const job = queue.then(async () => {
    const now = Date.now(), f = fails.get(c.ip);
    if (f && f.until > now) throw new HttpError(429, `Terlalu banyak percobaan. Coba lagi ${Math.ceil((f.until - now) / 60_000)} menit lagi.`, `Too many attempts. Try again in ${Math.ceil((f.until - now) / 60_000)} min.`);
    recent = recent.filter((t) => t > now - 60_000); if (recent.length >= GLOBAL_PER_MIN) throw new HttpError(429, 'Terlalu banyak percobaan masuk. Tunggu satu menit.', 'Too many sign in attempts. Wait one minute.');
    const a = readAuth(); if (!a) throw new HttpError(503, 'Belum ada akun. Jalankan npm run setup dulu.', 'There is no account yet. Run npm run setup first.');
    const user = String(body.user ?? '').trim().toLowerCase(), key = await scrypt(String(body.pass ?? ''), Buffer.from(a.salt, 'base64'));
    const ok = user === a.user.trim().toLowerCase() && eq(key, Buffer.from(a.hash, 'base64')) && checkCode(a.totp, String(body.code ?? ''));
    if (!ok) {
      recent.push(now); const n = (f && f.until === 0 ? f.n : 0) + 1; fails.set(c.ip, { n, until: n >= LOCK_FAILS ? now + LOCK_MS : 0 }); if (fails.size > 5000) fails.clear();
      throw new HttpError(401, 'Nama, kata sandi, atau kode tidak cocok.', 'The name, password or code does not match.');
    }
    fails.delete(c.ip); return open(c, a.user);
  });
  queue = job.catch(() => undefined); return job;
}
/** Finds the session and keeps it alive while it is used. */
export function identify(c: Ctx): string | null {
  const t = cookies(c.req)[COOKIE]; if (!t || t.length > 100) return null;
  const now = Date.now(), s = qs.get.get(sha(t), now) as Session | undefined; if (!s || s.host !== c.site) return null;
  c.user = s.user; c.session = s.h; if (now - s.seen < 3_600_000) return null;
  qs.touch.run(now, now + LIFE, c.ip, s.h); return cookie(t, LIFE / 1000);
}
export const logout = (c: Ctx) => { if (c.session) qs.del.run(c.session); return cookie('', 0); };
export const sessions = (c: Ctx) => (qs.list.all(Date.now()) as Session[]).map((s) => ({ id: s.h.slice(0, 16), created: s.created, seen: s.seen, ip: s.ip, ua: s.ua, host: s.host, current: s.h === c.session }));
export const revoke = (id: string) => { for (const s of qs.list.all(Date.now()) as Session[]) if (s.h.startsWith(id) && id.length === 16) qs.del.run(s.h); };

// Moving between the two hosts without a second login: a code that works once, for one minute.
const codes = new Map<string, { user: string; site: string; until: number }>();
export function handoff(c: Ctx, to: 'schedule' | 'todolist') {
  const now = Date.now(); for (const [k, v] of codes) if (v.until < now) codes.delete(k);
  const code = crypto.randomBytes(24).toString('base64url'); codes.set(sha(code), { user: c.user!, site: to, until: now + 60_000 });
  return `${to === 'todolist' ? cfg.todoUrl : cfg.scheduleUrl}/_api/enter?code=${code}`;
}
export function enter(c: Ctx, code: string) { const k = sha(code), x = codes.get(k); codes.delete(k); return x && x.until > Date.now() && x.site === c.site ? open(c, x.user) : null; }
