import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

const root = path.resolve(import.meta.dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sched-')), port = 3900 + (process.pid % 90);
const pass = crypto.randomBytes(9).toString('base64url'), secret = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', salt = crypto.randomBytes(16);
let app: ChildProcess;
const hosts = { s: `schedule.localhost:${port}`, t: `todolist.localhost:${port}` };
type R = { status: number; headers: http.IncomingHttpHeaders; body: string; json: () => any };
const call = (host: string, p: string, o: { method?: string; body?: unknown; cookie?: string; origin?: string | null; headers?: Record<string, string> } = {}) => new Promise<R>((ok, no) => {
  const data = o.body === undefined ? undefined : JSON.stringify(o.body), h: Record<string, string> = { host, ...o.headers }; if (data) h['content-type'] = 'application/json'; if (o.cookie) h.cookie = o.cookie;
  if (o.origin !== null && (o.method ?? 'GET') !== 'GET') h.origin = o.origin ?? `http://${host}`;
  const r = http.request({ host: '127.0.0.1', port, path: p, method: o.method ?? 'GET', headers: h }, (res) => { const b: Buffer[] = []; res.on('data', (x) => b.push(x)); res.on('end', () => { const body = Buffer.concat(b).toString(); ok({ status: res.statusCode!, headers: res.headers, body, json: () => JSON.parse(body) }); }); }); r.on('error', no); r.end(data);
});
const { totp } = await (async () => { process.env.DATA_DIR = path.join(dir, 'unit'); return import('../server/auth.ts'); })();
const code = (shift = 0) => totp(secret, Math.floor(Date.now() / 30_000) + shift);
let cookie = '', cookieT = '';
before(async () => {
  fs.writeFileSync(path.join(dir, 'auth.json'), JSON.stringify({ user: 'Uji', salt: salt.toString('base64'), hash: crypto.scryptSync(pass, salt, 64, { N: 1 << 15, r: 8, p: 1, maxmem: 64 << 20 }).toString('base64'), totp: secret }));
  app = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/main.ts'], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, INSECURE: '1', HOST: '127.0.0.1', PORT: String(port), DATA_DIR: path.join(dir, 'data'), AUTH_FILE: path.join(dir, 'auth.json'), SCHEDULE_HOST: 'schedule.localhost', TODO_HOST: 'todolist.localhost' } });
  await new Promise<void>((r) => app.stdout!.on('data', (d) => String(d).includes('schedule http') && r()));
});
after(() => { app.kill(); fs.rmSync(dir, { recursive: true, force: true }); });

test('unknown hosts and logged out requests get nothing', async () => {
  assert.equal((await call('lain.contoh', '/')).status, 421); assert.equal((await call('127.0.0.1:3007', '/api/health')).json().ok, true);
  assert.equal((await call(hosts.s, '/_api/sync')).status, 401); assert.equal((await call(hosts.s, '/_api/ops', { method: 'POST', body: { ops: [] } })).status, 401);
});
test('login needs password and a fresh code, from this page only', async () => {
  const part = Date.now() % 30_000; if (part > 24_000) await new Promise((r) => setTimeout(r, 30_100 - part)); // stay inside one code period
  const body = (o = {}) => ({ user: 'uji ', pass, code: code(-1), ...o });
  assert.equal((await call(hosts.s, '/_api/login', { method: 'POST', body: body(), origin: 'https://jahat.contoh' })).status, 403); assert.equal((await call(hosts.s, '/_api/login', { method: 'POST', body: body(), origin: null })).status, 403);
  assert.equal((await call(hosts.s, '/_api/login', { method: 'POST', body: body({ pass: 'salah' }) })).status, 401); assert.equal((await call(hosts.s, '/_api/login', { method: 'POST', body: body({ code: '000000' }) })).status, 401);
  const ok = await call(hosts.s, '/_api/login', { method: 'POST', body: body() }); assert.equal(ok.status, 200); const set = ok.headers['set-cookie']![0]; assert.match(set, /HttpOnly; SameSite=Lax/); cookie = set.split(';')[0];
  assert.equal((await call(hosts.s, '/_api/login', { method: 'POST', body: body() })).status, 401, 'kode yang sama tidak bisa dipakai dua kali');
  assert.equal((await call(hosts.s, '/_api/me', { cookie })).json().user, 'Uji'); assert.equal((await call(hosts.t, '/_api/me', { cookie })).status, 401, 'sesi tidak berlaku di alamat lain');
});
test('operations sync, repeat safely and keep history', async () => {
  const put = (ops: unknown[], id?: string) => call(hosts.s, '/_api/ops', { method: 'POST', cookie, body: { ops, id } });
  const a = (await put([{ o: 'set', k: 'day', i: '2026-12-25', v: { c: { 0: 'S' } } }, { o: 'set', k: 'tx', i: 't1', v: { amt: 5000, dir: 'out' } }, { o: 'set', k: 'task', i: 'k1', v: { title: 'Uji' } }, { o: 'set', k: 'tx', i: 't2', v: { amt: 'x' } }], 'b1')).json();
  assert.equal(a.bad.length, 1); assert.equal(a.bad[0].n, 3); const same = (await put([{ o: 'set', k: 'tx', i: 't1', v: { amt: 9 } }], 'b1')).json(); assert.equal(same.rev, a.rev);
  let s = (await call(hosts.s, '/_api/sync?since=0', { cookie })).json(); assert.equal(s.rows.length, 3); assert.equal(s.rows.find((r: { k: string }) => r.k === 'tx').d.amt, 5000);
  await put([{ o: 'del', k: 'tx', i: 't1' }]); s = (await call(hosts.s, `/_api/sync?since=${a.rev}`, { cookie })).json(); assert.deepEqual(s.rows, [{ k: 'tx', i: 't1', d: null }]);
  assert.equal((await call(hosts.s, '/_api/history?k=tx&i=t1', { cookie })).json().items[0].d.amt, 5000);
});
test('the todolist address only ever sees tasks', async () => {
  const url = new URL((await call(hosts.s, '/_api/handoff', { method: 'POST', cookie, body: {} })).json().url); assert.equal(url.host, hosts.t);
  assert.equal((await call(hosts.s, url.pathname + url.search)).headers['set-cookie'], undefined, 'kode hanya untuk alamat tujuan');
  const u2 = new URL((await call(hosts.s, '/_api/handoff', { method: 'POST', cookie, body: {} })).json().url), r = await call(hosts.t, u2.pathname + u2.search); cookieT = r.headers['set-cookie']![0].split(';')[0]; assert.equal(r.status, 303);
  assert.equal((await call(hosts.t, u2.pathname + u2.search)).headers['set-cookie'], undefined, 'kode sekali pakai');
  const s = (await call(hosts.t, '/_api/sync?since=0', { cookie: cookieT })).json(); assert.deepEqual(s.rows.map((x: { k: string }) => x.k), ['task']);
  const back = (await call(hosts.t, '/_api/handoff', { method: 'POST', cookie: cookieT, body: {} })).json().url; assert.equal(new URL(back).host, hosts.s); assert.equal(new URL(back).search, '', 'dari Todolist tidak ada tiket masuk ke data uang');
  const bad = (await call(hosts.t, '/_api/ops', { method: 'POST', cookie: cookieT, body: { ops: [{ o: 'set', k: 'wallet', i: 'w', v: { name: 'x' } }] } })).json(); assert.equal(bad.bad.length, 1); assert.equal((await call(hosts.t, '/_api/history?k=tx&i=t1', { cookie: cookieT })).status, 404);
});
test('unknown paths, names and sockets are refused', async () => {
  for (const p of ['/app', '/api/user', '/admin/']) assert.ok([404, 503].includes((await call(hosts.t, p, { cookie: cookieT, headers: { accept: 'text/html' } })).status), p);
  assert.equal((await call('lain.contoh.id', '/app', { headers: { accept: 'text/html' } })).status, 421);
  const denied = await new Promise<string>((ok) => { const k = net.connect(port, '127.0.0.1', () => k.write(`GET /ws/v2/a HTTP/1.1\r\nHost: ${hosts.t}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nOrigin: http://${hosts.t}\r\n\r\n`)); k.on('data', (d) => ok(String(d))); }); assert.match(denied, /403/);
});
test('sessions can be listed and ended', async () => {
  const l = (await call(hosts.s, '/_api/sessions', { cookie })).json().items; assert.equal(l.length, 2); const other = l.find((x: { current: boolean }) => !x.current);
  await call(hosts.s, '/_api/sessions', { method: 'POST', cookie, body: { id: other.id } }); assert.equal((await call(hosts.t, '/_api/me', { cookie: cookieT })).status, 401);
  await call(hosts.s, '/_api/logout', { method: 'POST', cookie, body: {} }); assert.equal((await call(hosts.s, '/_api/me', { cookie })).status, 401);
});
test('repeated wrong passwords lock the address', async () => {
  for (let i = 0; i < 5; i++) await call(hosts.s, '/_api/login', { method: 'POST', body: { user: 'uji', pass: 'salah', code: '1' } });
  assert.equal((await call(hosts.s, '/_api/login', { method: 'POST', body: { user: 'uji', pass, code: code(1) } })).status, 429);
});
