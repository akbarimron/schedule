// The interface language. Pages carry both languages: scripts/lang.ts pairs every text with web/lang/en.ts at build time.
// In the browser it is fixed when the page loads (switching reloads). On the server it is set around one synchronous step.
let en = typeof document !== 'undefined' && document.documentElement.lang === 'en';
export const EN = en;
export const isEn = () => en;
/** Picks one of two texts, for code that also runs on the server. */
export const L = (id: string, eng: string) => (en ? eng : id);
export function inLang<T>(eng: boolean, run: () => T): T { const old = en; en = eng; try { return run(); } finally { en = old; } }
/** English plural: 1 task, 2 tasks. */
export const pl = (n: unknown, one: string, many: string) => (String(n) === '1' ? one : many);
