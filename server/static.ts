import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { cfg, type Site } from './config.ts';
import { headers, type Ctx } from './http.ts';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
type Asset = { type: string; raw: Buffer; br?: Buffer; gz?: Buffer; etag: string; immutable: boolean };
const files = new Map<string, Asset>(); let shell = '', scripts = '';
function load() {
  files.clear(); if (!fs.existsSync(cfg.dist)) return;
  for (const e of fs.readdirSync(cfg.dist, { recursive: true, withFileTypes: true })) {
    if (!e.isFile() || /\.(br|gz|map)$/.test(e.name)) continue;
    const full = path.join(e.parentPath, e.name), rel = path.relative(cfg.dist, full).split(path.sep).join('/'), raw = fs.readFileSync(full), opt = (x: string) => (fs.existsSync(full + x) ? fs.readFileSync(full + x) : undefined);
    files.set(rel, { type: TYPES[path.extname(e.name)] ?? 'application/octet-stream', raw, br: opt('.br'), gz: opt('.gz'), etag: `"${crypto.createHash('sha256').update(raw).digest('base64url').slice(0, 20)}"`, immutable: rel.startsWith('_assets/') });
  }
  shell = files.get('index.html')?.raw.toString('utf8') ?? '';
  scripts = [...shell.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
}
load();
export const hasBuild = () => shell !== '';
function send(c: Ctx, a: Asset, cache: string) {
  const accept = String(c.req.headers['accept-encoding'] ?? ''), h: Record<string, string> = headers({ 'content-type': a.type, 'cache-control': cache, etag: a.etag, vary: 'accept-encoding' });
  if (c.req.headers['if-none-match'] === a.etag) { c.res.writeHead(304, h); c.res.end(); return; }
  let body = a.raw; if (a.br && /\bbr\b/.test(accept)) { body = a.br; h['content-encoding'] = 'br'; } else if (a.gz && /\bgzip\b/.test(accept)) { body = a.gz; h['content-encoding'] = 'gzip'; }
  h['content-length'] = String(body.length); c.res.writeHead(200, h); c.res.end(c.req.method === 'HEAD' ? undefined : body);
}
export function serveFile(c: Ctx, name: string) {
  const a = files.get(name); if (!a || name === 'index.html') return false;
  send(c, a, a.immutable ? 'public, max-age=31536000, immutable' : 'no-cache'); return true;
}
const NAMES: Record<Site, [string, string, string]> = { schedule: ['Schedule', 'Habit per jam, keuangan, dan jadwal kuliah dalam satu tempat.', 'Hourly habits, money, and the college week in one place.'], todolist: ['Todolist', 'Tugas, papan, dan kalender Anda dalam satu tempat.', 'Your tasks, board and calendar in one place.'] };
const SHORT: Record<Site, [string, string, string][]> = { schedule: [['/habit', 'Isi jam hari ini', 'Fill in today'], ['/planner', 'Catat pengeluaran', 'Add an expense'], ['/college', 'Jadwal minggu ini', 'This week']], todolist: [['/', 'Tugas hari ini', 'Today'], ['/papan', 'Papan', 'Board']] };
export function servePage(c: Ctx, status = 200) {
  const [name, id, eng] = NAMES[c.site], about = cfg.lang === 'en' ? eng : id, other = c.site === 'schedule' ? cfg.todoUrl : cfg.scheduleUrl;
  const html = Buffer.from(shell.replaceAll('%SITE%', c.site).replaceAll('%NAME%', name).replaceAll('%ABOUT%', about).replaceAll('%OTHER%', other).replaceAll('%LANG%', cfg.lang));
  const csp = `default-src 'none'; script-src 'self' ${scripts}; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; media-src blob:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`;
  c.res.writeHead(status, headers({ 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': csp, 'permissions-policy': 'camera=(), geolocation=(), microphone=(self)', 'x-frame-options': 'DENY', 'content-length': String(html.length) }));
  c.res.end(c.req.method === 'HEAD' ? undefined : html);
}
export function serveManifest(c: Ctx) {
  const en = c.url.searchParams.get('l') === 'en', [name, id, eng] = NAMES[c.site], about = en ? eng : id, body = JSON.stringify({ id: '/', name, short_name: name, description: about, lang: en ? 'en' : 'id', start_url: '/', scope: '/', display: 'standalone', launch_handler: { client_mode: 'focus-existing' }, background_color: '#fbf9f5', theme_color: '#fbf9f5',
    icons: [192, 512].flatMap((s) => [{ src: `/_assets/icon-${c.site}-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any' }, { src: `/_assets/icon-${c.site}-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'maskable' }]),
    shortcuts: SHORT[c.site].map(([url, a, b]) => ({ name: en ? b : a, url })) });
  c.res.writeHead(200, headers({ 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'no-cache' })); c.res.end(body);
}
