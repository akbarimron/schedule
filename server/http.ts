import type http from 'node:http';
import zlib from 'node:zlib';
import { cfg, type Site } from './config.ts';

export type Ctx = { req: http.IncomingMessage; res: http.ServerResponse; url: URL; site: Site; ip: string; user?: string; session?: string };
export class HttpError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }

export const normIp = (raw?: string) => { const s = (raw ?? '').trim(); return s.startsWith('::ffff:') ? s.slice(7) : s; };
/** The tunnel runs in Docker, so its header is believed only from loopback or the Docker range. */
const trusted = (ip: string) => ip === '127.0.0.1' || ip === '::1' || /^172\.(1[6-9]|2\d|3[01])\./.test(ip);
export function clientIp(req: http.IncomingMessage) {
  const peer = normIp(req.socket.remoteAddress), cf = req.headers['cf-connecting-ip'];
  return trusted(peer) && typeof cf === 'string' && cf.length < 64 ? normIp(cf) : peer;
}
export function cookies(req: http.IncomingMessage) {
  const out: Record<string, string> = {};
  for (const part of (req.headers.cookie ?? '').split(';')) { const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim(); }
  return out;
}
export async function readBody(req: http.IncomingMessage, max = 1_000_000) {
  const chunks: Buffer[] = []; let n = 0;
  for await (const c of req) { n += (c as Buffer).length; if (n > max) throw new HttpError(413, 'Data yang dikirim terlalu besar.'); chunks.push(c as Buffer); }
  return Buffer.concat(chunks);
}
export async function readJson<T>(req: http.IncomingMessage, max?: number): Promise<T> {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) throw new HttpError(415, 'Permintaan harus berupa JSON.');
  try { return JSON.parse((await readBody(req, max)).toString('utf8')) as T; } catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(400, 'JSON tidak bisa dibaca.'); }
}
const BASE = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin' };
export const headers = (extra: Record<string, string> = {}) => ({ ...BASE, ...(cfg.insecure ? {} : { 'strict-transport-security': 'max-age=31536000' }), ...extra });
export function json(c: Ctx, data: unknown, status = 200, extra: Record<string, string> = {}) {
  let body: Buffer = Buffer.from(JSON.stringify(data)); const h: Record<string, string> = headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra });
  if (body.length > 1400 && /\bbr\b/.test(String(c.req.headers['accept-encoding'] ?? ''))) { body = zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }); h['content-encoding'] = 'br'; h.vary = 'accept-encoding'; }
  h['content-length'] = String(body.length); c.res.writeHead(status, h); c.res.end(c.req.method === 'HEAD' ? undefined : body);
}
export const redirect = (c: Ctx, to: string, status = 302, extra: Record<string, string> = {}) => { c.res.writeHead(status, headers({ location: to, 'cache-control': 'no-store', ...extra })); c.res.end(); };
