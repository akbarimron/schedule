import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';
const subs = new Set<() => void>(), ping = () => { for (const f of subs) f(); };
addEventListener('popstate', ping);
const read = () => location.pathname + location.search;
export const usePath = () => { const s = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read), i = s.indexOf('?'); return { path: (i < 0 ? s : s.slice(0, i)).replace(/(.)\/$/, '$1'), query: new URLSearchParams(i < 0 ? '' : s.slice(i)) }; };
export function go(to: string, replace = false) { if (to === read()) return; history[replace ? 'replaceState' : 'pushState'](null, '', to); ping(); if (!replace && !to.startsWith('?')) scrollTo({ top: 0, behavior: 'instant' }); }
export function setQuery(v: Record<string, string | null>) { const q = new URLSearchParams(location.search); for (const [k, x] of Object.entries(v)) if (x === null) q.delete(k); else q.set(k, x); const s = q.toString(); go(location.pathname + (s ? `?${s}` : ''), true); }
export function A({ href = '/', onClick, ...p }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a href={href} {...p} onClick={(e: MouseEvent<HTMLAnchorElement>) => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button || p.target || !href.startsWith('/')) return; e.preventDefault(); go(href); }} />;
}
