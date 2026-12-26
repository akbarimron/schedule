import { useSyncExternalStore, type ReactNode } from 'react';
export type QuickMode = 'auto' | 'money' | 'hours' | 'task' | 'ask';
type Q = { open: boolean; used: boolean; mode: QuickMode; text: string; date?: string; week?: string };
let q: Q = { open: false, used: false, mode: 'auto', text: '' }; const subs = new Set<() => void>();
const put = (n: Partial<Q>) => { q = { ...q, ...n }; for (const f of subs) f(); };
export const openQuick = (o: Partial<Pick<Q, 'mode' | 'text' | 'date' | 'week'>> = {}) => put({ mode: 'auto', text: '', date: undefined, week: undefined, ...o, open: true, used: true });
export const closeQuick = () => put({ open: false });
export const useQuick = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => q);
/** The box is loaded the first time it is needed. */
export const QuickHost = ({ children }: { children: ReactNode }) => (useQuick().used ? children : null);
