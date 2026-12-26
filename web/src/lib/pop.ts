// What floats above the page: a small preview, one tool, and the pane that splits the screen.
import { useSyncExternalStore } from 'react';
import type { Block, Task } from '../../../shared/types.ts';
import { setQuery } from './router.tsx';
import { setting } from './store.ts';

export type Look = { k: 'task' | 'block' | 'proj' | 'day'; id: string };
export type Extra = { id: string; title: string; proj?: string; dur?: number };
export type Tool =
  | { k: 'seats'; title: string; date: string; start?: number; dur: number; skip?: string; verb?: string; apply: (date: string, start: number, dur: number) => void; none?: (date: string) => void }
  | { k: 'copy'; tasks: Task[]; blocks?: Block[]; from: string; name: string }
  | { k: 'pick'; title: string; hint?: string; skip: (t: Task) => boolean; extra?: Extra[]; one?: boolean; verb: (n: number) => string; done: (tasks: Task[], extra: Extra[]) => void }
  | { k: 'kinds' } | { k: 'block'; id: string };
type Peek = Look & { at: DOMRect; n: number };
let peek: Peek | null = null, tool: Tool | null = null, pane: Look | null = null, seq = 0; const subs = new Set<() => void>(), ping = () => { for (const f of subs) f(); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
try { pane = JSON.parse(sessionStorage.getItem('pane') ?? 'null') as Look | null; } catch { /* private window */ }
export const usePeek = () => useSyncExternalStore(sub, () => peek), useTool = () => useSyncExternalStore(sub, () => tool), usePane = () => useSyncExternalStore(sub, () => pane);
/** Opens the preview beside the thing that was pressed. */
export const look = (v: Look, el: Element) => { peek = { ...v, at: el.getBoundingClientRect(), n: ++seq }; ping(); };
export const unlook = (n?: number) => { if (peek && (n === undefined || peek.n === n)) { peek = null; ping(); } };
export const use = (t: Tool | null) => { tool = t; ping(); };
export const WIDE = '(min-width: 72rem)';
export const canSplit = () => matchMedia(WIDE).matches;
export const split = (v: Look | null) => { pane = v; try { if (v) sessionStorage.setItem('pane', JSON.stringify(v)); else sessionStorage.removeItem('pane'); } catch { /* private window */ } ping(); };
export type OpenAs = 'popup' | 'panel' | 'belah';
/** Shift with a click or Enter goes straight to the right half. */
const way = (): OpenAs => ((window.event as MouseEvent | undefined)?.shiftKey && canSplit() ? 'belah' : setting<OpenAs>('openAs', 'popup'));
/** A pressed task opens the way the person chose in settings. */
export function openTask(id: string, el: Element) { const how = way(); if (how === 'popup') look({ k: 'task', id }, el); else if (how === 'belah' && canSplit()) split({ k: 'task', id }); else setQuery({ t: id }); }
export function openBlock(id: string, el: Element) { const how = way(); if (how === 'popup') look({ k: 'block', id }, el); else if (how === 'belah' && canSplit()) split({ k: 'block', id }); else use({ k: 'block', id }); }
