import path from 'node:path';

const env = process.env, root = path.resolve(import.meta.dirname, '..');
try { process.loadEnvFile(path.join(root, '.env')); } catch { /* .env is optional */ }
const port = Number(env.PORT ?? 3007), dataDir = env.DATA_DIR ?? path.join(root, 'data');
const scheduleHost = env.SCHEDULE_HOST ?? 'schedule.localhost', todoHost = env.TODO_HOST ?? 'todolist.localhost';
const insecure = env.INSECURE ? env.INSECURE === '1' : scheduleHost.endsWith('.localhost'); // plain http, only for names on this computer
const suffix = insecure ? `:${port}` : '', scheme = insecure ? 'http' : 'https';
export const cfg = {
  insecure, port, root, dataDir,
  /** Language for someone who has not chosen one: id, en, or auto to follow the browser. */
  lang: ['id', 'en', 'auto'].includes(env.APP_LANG ?? '') ? env.APP_LANG! : 'auto',
  host: env.HOST ?? '127.0.0.1',
  dist: path.join(root, 'dist'),
  authFile: env.AUTH_FILE ?? path.join(dataDir, 'auth.json'),
  ai: { key: env.AI_KEY ?? '', url: env.AI_URL ?? 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: env.AI_MODEL ?? 'gemini-3.5-flash-lite', name: env.AI_NAME ?? 'Gemini' },
  scheduleHost: scheduleHost + suffix, todoHost: todoHost + suffix,
  scheduleUrl: `${scheme}://${scheduleHost}${suffix}`, todoUrl: `${scheme}://${todoHost}${suffix}`,
};
export type Site = 'schedule' | 'todolist';
