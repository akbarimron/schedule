import type { ReactNode } from 'react';
import type { Project, Task } from '../../../../shared/types.ts';
import { cx } from '../../lib/env.ts';
import { Icon } from '../../lib/icons.tsx';
import { setQuery, usePath } from '../../lib/router.tsx';
import { Btn, Select } from '../../lib/ui.tsx';
import type { TaskData } from './data.ts';

/** q: words that all have to appear. k: '' everything, '-' no project, 'p:id' one project, 'g:name' a whole group. */
export type Filter = { q: string; k: string };
export const isOn = (f: Filter) => !!(f.q.trim() || f.k);
type Look = { title?: string; note?: string; proj?: string; tags?: string[]; place?: string; pri?: number };
/** Answers whether something belongs to what is being looked for. */
export function sift(f: Filter, proj: Map<string, Project>) {
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean), id = f.k.startsWith('p:') ? f.k.slice(2) : '', group = f.k.startsWith('g:') ? f.k.slice(2) : null;
  return (x: Look) => { const p = proj.get(x.proj ?? ''); if (f.k === '-' ? !!p : id ? x.proj !== id : group !== null ? !p || (p.group ?? '') !== group : false) return false; if (!words.length) return true; const s = `${x.title ?? ''} ${x.note ?? ''} ${(x.tags ?? []).map((g) => `#${g}`).join(' ')} ${p?.name ?? ''} ${x.place ?? ''} ${x.pri === 3 ? 'penting' : x.pri === 2 ? 'didahulukan' : ''}`.toLowerCase(); return words.every((w) => s.includes(w)); };
}
/** The same task data with only the matching tasks in it. `blocks` stays whole, because free time depends on all of them. */
export function narrow(d: TaskData, f: Filter): TaskData {
  if (!isOn(f)) return d; const ok = sift(f, d.proj), keep = (l: Task[]) => l.filter(ok);
  return { ...d, tasks: keep(d.tasks), top: keep(d.top), shown: keep(d.shown), open: keep(d.open), gone: keep(d.gone), parts: new Map([...d.parts].map(([k, l]) => [k, l.filter((p) => ok(p.t))] as const)) };
}
export const useFilter = (): [Filter, (f: Partial<Filter>) => void] => { const { query } = usePath(), f = { q: query.get('q') ?? '', k: query.get('k') ?? '' }; return [f, (v) => setQuery({ ...('q' in v ? { q: v.q || null } : {}), ...('k' in v ? { k: v.k || null } : {}) })]; };
/** Every category: a whole group, one project, or no project. */
export function CatOptions({ d, all = 'Semua kategori' }: { d: Pick<TaskData, 'live' | 'groups'>; all?: string }) {
  return <><option value="">{all}</option><option value="-">Tanpa proyek</option>{d.groups.map((g) => { const l = d.live.filter((p) => (p.group ?? '') === g); return l.length ? <optgroup key={g || 'x'} label={g || 'Lainnya'}>{g && l.length > 1 && <option value={`g:${g}`}>Semua di {g}</option>}{l.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.name}</option>)}</optgroup> : null; })}</>;
}
export function FilterBar({ d, f, set, hits, placeholder = 'Cari tugas', cat = true, children, className }: { d: TaskData; f: Filter; set: (f: Partial<Filter>) => void; hits?: number; placeholder?: string; cat?: boolean; children?: ReactNode; className?: string }) {
  const on = isOn(f);
  return <div className={cx('fbar', className)} role="search"><label className="fbar-q"><Icon n="search" size={18} /><input type="search" aria-label={placeholder} placeholder={placeholder} value={f.q} autoComplete="off" onChange={(e) => set({ q: e.target.value })} onKeyDown={(e) => { if (e.key === 'Escape' && f.q) { e.stopPropagation(); set({ q: '' }); } }} /></label>
    {cat && <Select aria-label="Kategori" value={f.k} onChange={(e) => set({ k: e.target.value })}><CatOptions d={d} /></Select>}{children}{on && <Btn small look="quiet" icon="close" onClick={() => set({ q: '', k: '' })}>Hapus saringan</Btn>}{on && hits !== undefined && <span className="fbar-n" role="status">{hits ? `${hits} cocok` : 'Tidak ada yang cocok'}</span>}</div>;
}
