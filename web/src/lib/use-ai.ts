import { useRef, useState } from 'react';
import type { Action } from '../../../shared/actions.ts';
import { startOfWeek, today } from '../../../shared/dates.ts';
import { api } from './api.ts';
import { act, setting } from './store.ts';
export type Turn = { me?: string; say?: string; actions?: { a: Action; on: boolean }[]; saved?: number; error?: string };
export function useAi() {
  const [turns, setTurns] = useState<Turn[]>([]), [busy, setBusy] = useState(false), stop = useRef<AbortController | null>(null);
  const ask = async (text: string, o: { image?: string; audio?: string; date?: string; week?: string; shown?: string } = {}) => {
    const me = o.shown ?? (text || (o.image ? 'Foto struk' : 'Rekaman suara')), history = turns.flatMap((t) => [...(t.me ? [{ role: 'user' as const, text: t.me }] : []), ...(t.say ? [{ role: 'assistant' as const, text: t.say }] : [])]).slice(-6);
    setTurns((t) => [...t, { me }]); setBusy(true); stop.current = new AbortController(); const end = (p: Turn) => setTurns((t) => [...t.slice(0, -1), { ...t.at(-1), ...p }]);
    try { const { shown: _s, ...rest } = o, r = await api<{ say: string; heard?: string; actions: Action[] }>('ai', { text, history, date: rest.date ?? today(), week: rest.week ?? startOfWeek(today(), setting('firstDay', 0)), ...rest }, stop.current.signal); end({ ...(r.heard ? { me: r.heard } : {}), say: r.say, actions: r.actions.map((a) => ({ a, on: true })) }); return r; }
    catch (e) { end({ error: (e as Error).name === 'AbortError' ? 'Dihentikan.' : (e as Error).message }); return null; } finally { setBusy(false); }
  };
  const toggle = (i: number, j: number) => setTurns((t) => t.map((x, k) => (k === i ? { ...x, actions: x.actions?.map((y, m) => (m === j ? { ...y, on: !y.on } : y)) } : x)));
  const save = (i: number) => { const on = turns[i].actions?.filter((x) => x.on) ?? []; act(on.flatMap((x) => x.a.ops), on.length === 1 ? on[0].a.label : `${on.length} perubahan dari AI`); setTurns((t) => t.map((x, k) => (k === i ? { ...x, saved: on.length } : x))); };
  return { turns, busy, ask, toggle, save, cancel: () => stop.current?.abort(), clear: () => setTurns([]) };
}
