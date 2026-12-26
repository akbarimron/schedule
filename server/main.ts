import http from 'node:http';
import { inLang } from '../shared/lang.ts';
import type { Op, Scope } from '../shared/schema.ts';
import { KINDS, type Kind } from '../shared/schema.ts';
import { aiInfo, ask, type AskBody } from './ai.ts';
import { enter, handoff, identify, login, logout, revoke, sessions } from './auth.ts';
import { cfg, type Site } from './config.ts';
import { applyOps, backup, historyOf, onChange, since } from './db.ts';
import { clientIp, headers, HttpError, json, readJson, redirect, wantsEnglish, type Ctx } from './http.ts';
import { hasBuild, serveFile, serveManifest, servePage } from './static.ts';

const started = Date.now();
const siteOf = (host?: string): Site | null => { const h = (host ?? '').toLowerCase(); return h === cfg.scheduleHost ? 'schedule' : h === cfg.todoHost ? 'todolist' : null; };
/** The Todolist host is for tasks alone, so money and habit data are never served there. */
const scopesOf = (c: Ctx): Scope[] | null => (c.site === 'todolist' ? ['task'] : null);
const PAGES: Record<Site, RegExp> = { schedule: /^\/(masuk|habit|planner|college|todolist|setelan)?(\/[\w-]*)*$/, todolist: /^\/(masuk|t|mendatang|papan|daftar|kalender|proyek|setelan)?(\/[\w:-]*)*$/ };

const live = new Set<{ res: http.ServerResponse; client: string }>();
onChange((rev, from) => { for (const l of live) if (l.client !== from) l.res.write(`data: ${rev}\n\n`); });
setInterval(() => { for (const l of live) l.res.write(': \n\n'); }, 25_000).unref();
const aiUse = new Map<string, number[]>();

async function api(c: Ctx, path: string) {
  const m = c.req.method ?? 'GET';
  if (m !== 'GET' && m !== 'HEAD') {
    const origin = c.req.headers.origin; // same page only
    if (origin !== (c.site === 'todolist' ? cfg.todoUrl : cfg.scheduleUrl)) throw new HttpError(403, 'Permintaan dari alamat lain ditolak.', 'Requests from another address are refused.');
  }
  if (path === 'login' && m === 'POST') { const set = await login(c, await readJson(c.req, 4000)); return json(c, { ok: true }, 200, { 'set-cookie': set }); }
  if (path === 'enter' && m === 'GET') { const set = enter(c, c.url.searchParams.get('code') ?? ''); return redirect(c, '/', 303, set ? { 'set-cookie': set } : {}); }
  const refresh = identify(c), extra: Record<string, string> = refresh ? { 'set-cookie': refresh } : {};
  if (!c.user) throw new HttpError(401, 'Silakan masuk lagi.', 'Please sign in again.');
  if (path === 'me') return json(c, { user: c.user, site: c.site, schedule: cfg.scheduleUrl, todolist: cfg.todoUrl, ai: aiInfo() }, 200, extra);
  if (path === 'sync' && m === 'GET') return json(c, since(Math.max(0, Number(c.url.searchParams.get('since')) || 0), scopesOf(c)), 200, extra);
  if (path === 'ops' && m === 'POST') {
    const b = await readJson<{ ops: Op[]; id?: string; client?: string }>(c.req, 3_000_000);
    if (!Array.isArray(b.ops) || b.ops.length > 5000) throw new HttpError(400, 'Daftar perubahan tidak valid.', 'The list of changes is not valid.');
    return json(c, inLang(wantsEnglish(c.req), () => applyOps(b.ops, { src: `web:${c.site}`, scopes: scopesOf(c), batch: typeof b.id === 'string' ? b.id.slice(0, 64) : undefined, client: typeof b.client === 'string' ? b.client : undefined })));
  }
  if (path === 'live' && m === 'GET') {
    c.res.writeHead(200, headers({ 'content-type': 'text/event-stream', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' })); c.res.write('retry: 4000\n\n');
    const l = { res: c.res, client: c.url.searchParams.get('client') ?? '' }; live.add(l); c.req.on('close', () => live.delete(l)); return;
  }
  if (path === 'history' && m === 'GET') {
    const k = c.url.searchParams.get('k') as Kind, i = c.url.searchParams.get('i') ?? '', s = scopesOf(c);
    if (!(k in KINDS) || (s && KINDS[k].scope !== 'all' && !s.includes(KINDS[k].scope))) throw new HttpError(404, 'Riwayat tidak ada.', 'There is no history.');
    return json(c, { items: historyOf(k, i) });
  }
  if (path === 'ai' && m === 'POST') {
    const now = Date.now(), used = (aiUse.get(c.session!) ?? []).filter((t) => t > now - 300_000); if (used.length >= 40) throw new HttpError(429, 'AI dipakai terlalu cepat. Tunggu beberapa menit.', 'The AI is being used too fast. Wait a few minutes.');
    aiUse.set(c.session!, [...used, now]); return json(c, await ask(await readJson<AskBody>(c.req, 8_000_000), scopesOf(c), wantsEnglish(c.req)));
  }
  // Only towards Todolist: a login there never gets a pass into money and habit data.
  if (path === 'handoff' && m === 'POST') return json(c, { url: c.site === 'schedule' ? handoff(c, 'todolist') : cfg.scheduleUrl });
  if (path === 'sessions' && m === 'GET') return json(c, { items: sessions(c) });
  if (path === 'sessions' && m === 'POST') { revoke(String((await readJson<{ id: string }>(c.req, 2000)).id ?? '')); return json(c, { items: sessions(c) }); }
  if (path === 'logout' && m === 'POST') return json(c, { ok: true }, 200, { 'set-cookie': logout(c) });
  if (path === 'export' && m === 'GET') { const all = since(0, scopesOf(c)); return json(c, { app: 'schedule', exported: new Date().toISOString(), rows: all.rows }, 200, { 'content-disposition': `attachment; filename="schedule-${new Date().toLocaleDateString('sv-SE')}.json"` }); }
  throw new HttpError(404, 'Alamat ini tidak ada.', 'This address does not exist.');
}
async function route(req: http.IncomingMessage, res: http.ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://x'), p = url.pathname, site = siteOf(req.headers.host);
  const c: Ctx = { req, res, url, site: site === 'todolist' ? 'todolist' : 'schedule', ip: clientIp(req) };
  if (p === '/api/health' && site !== 'todolist') return json(c, { ok: true, up: Math.round((Date.now() - started) / 1000), build: hasBuild() });
  if (site === null) { res.writeHead(421, headers({ 'content-type': 'text/plain; charset=utf-8' })); res.end('Alamat ini tidak dikenal.'); return; }
  try {
    if (p.startsWith('/_api/')) return await api(c, p.slice(6));
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (p.startsWith('/_assets/') || p === '/sw.js' || p === '/favicon.svg') { if (serveFile(c, p.slice(1))) return; if (p !== '/favicon.svg' || site !== 'todolist') throw new HttpError(404, 'Berkas tidak ada.', 'There is no such file.'); }
      if (p === '/manifest.webmanifest') return serveManifest(c);
      if (p === '/robots.txt') { res.writeHead(200, headers({ 'content-type': 'text/plain' })); res.end('User-agent: *\nDisallow: /\n'); return; }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Cara akses ini tidak didukung.', 'This kind of request is not supported.');
    if (!hasBuild()) throw new HttpError(503, 'Tampilan belum dibangun.', 'The interface has not been built yet.');
    return servePage(c, PAGES[c.site].test(p) ? 200 : 404);
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500; if (status === 500) console.error(new Date().toISOString(), p, (e as Error).stack ?? e);
    if (res.headersSent) { res.destroy(); return; }
    const eng = wantsEnglish(req);
    json(c, { error: e instanceof HttpError ? (eng ? e.eng : e.message) : eng ? 'The server failed to process this. Try again.' : 'Server gagal memproses. Coba lagi.' }, status);
  }
}
const server = http.createServer((req, res) => { route(req, res).catch((e) => { console.error(e); res.destroy(); }); });
server.on('upgrade', (_req, socket) => { socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); });
server.requestTimeout = 180_000; server.headersTimeout = 20_000; server.keepAliveTimeout = 65_000;
server.listen(cfg.port, cfg.host, () => console.log(`schedule ${cfg.scheduleUrl} and ${cfg.todoUrl} on ${cfg.host}:${cfg.port}`));
const nightly = () => { try { backup(); } catch (e) { console.error('backup failed', (e as Error).message); } }; nightly(); setInterval(nightly, 6 * 3_600_000).unref();
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => { for (const l of live) l.res.end(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 1500).unref(); });
