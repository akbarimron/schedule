const d = document.documentElement.dataset;
export const site: 'schedule' | 'todolist' = d.site === 'todolist' ? 'todolist' : 'schedule';
export const other = d.other ?? '';
/** Where the task pages live: the root on the Todolist address, /todolist on Schedule. */
export const todoBase = site === 'todolist' ? '' : '/todolist';
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
import { flushSync } from 'react-dom';
let plain = false;
/** Runs a change that is already being animated by hand, so `smooth` inside it stays out of the way. */
export const plainly = (run: () => void) => { plain = true; try { flushSync(run); } finally { plain = false; } };
/** Lets named rows glide to their new place after a change. Browsers without it simply jump. */
export function smooth(run: () => void) { if (plain) { run(); return; } if (!document.startViewTransition || calm() || document.visibilityState !== 'visible') { run(); return; } const v = document.startViewTransition(() => flushSync(run)); v.ready.catch(() => undefined); v.finished.catch(() => undefined); }
