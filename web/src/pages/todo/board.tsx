import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { Op } from '../../../../shared/schema.ts';
import { DEFAULT_COLS, type Project, type Task } from '../../../../shared/types.ts';
import { cx, smooth } from '../../lib/env.ts';
import { useCards } from '../../lib/drag.ts';
import { setQuery, usePath } from '../../lib/router.tsx';
import { act, set, useSetting } from '../../lib/store.ts';
import { Btn, IconBtn, Menu, Select, Tick, Title } from '../../lib/ui.tsx';
import { openTask } from '../../lib/pop.ts';
import { archive, byPlan, colOf, colsOf, finish, type TaskData } from './data.ts';
import { freshProject, Meta, quickMenu, TaskAdd, useTick } from './parts.tsx';

const order = (a: Task, b: Task) => (a.sort ?? 1e9) - (b.sort ?? 1e9) || byPlan(a, b);
export function Board({ d, edit }: { d: TaskData; edit: (p: Project) => void }) {
  const { query } = usePath(), [last, setLast] = useSetting('board', ''), pid = query.get('p') ?? last, proj = d.proj.get(pid), cols = proj ? colsOf(proj) : DEFAULT_COLS, [full, setFull] = useState(false), [adding, setAdding] = useState<string | null>(null), side = useRef<HTMLDivElement>(null);
  const list = proj ? d.top.filter((t) => t.proj === proj.id && !t.arc) : d.shown, at = (t: Task) => { if (proj) return colOf(t, cols); if (t.done) return 'done'; const c = colsOf(d.proj.get(t.proj ?? '')); return colOf(t, c) === c[0].id ? 'todo' : 'doing'; };
  const inCol = (id: string) => list.filter((t) => at(t) === id).sort(cols.find((c) => c.id === id)?.done ? (a, b) => (b.done ?? '').localeCompare(a.done ?? '') || order(a, b) : order), vt = list.length < 80;
  const move = (id: string, zone: string, before: string | null) => {
    const t = d.byId.get(id), col = cols.find((c) => c.id === zone); if (!t || !col) return; const rest = inCol(zone).filter((x) => x.id !== id), i = before ? rest.findIndex((x) => x.id === before) : rest.length, prev = rest[i - 1]?.sort, next = rest[i]?.sort, ops: Op[] = [], was = at(t) === zone;
    if (was && !col.done && inCol(zone).findIndex((x) => x.id === id) === i) return; if (was && col.done) return;
    let sort: number; if ((i === 0 || prev !== undefined) && (i === rest.length || next !== undefined) && !(prev !== undefined && next !== undefined && next - prev < 1e-6)) sort = prev === undefined ? (next ?? 1) - 1 : next === undefined ? prev + 1 : (prev + next) / 2; else { [...rest.slice(0, i), t, ...rest.slice(i)].forEach((x, k) => { if (x.id !== id) ops.push(set('task', x.id, { sort: k + 1 })); }); sort = i + 1; }
    const real = proj ? zone : (() => { const c = colsOf(d.proj.get(t.proj ?? '')); return zone === 'todo' ? c[0].id : zone === 'doing' ? (c.filter((x) => !x.done)[1] ?? c[0]).id : (c.find((x) => x.done) ?? c.at(-1)!).id; })();
    if (col.done) ops.push(...finish(t, true, d.day), ...(t.rep ? [] : [set('task', id, { col: real })])); else ops.push(set('task', id, { col: real, sort, ...(t.done ? { done: null } : {}) }));
    smooth(() => act(ops, was ? 'Urutan diubah' : `${t.title} ke ${col.name}`, was));
  };
  const { held, over, grab } = useCards(move, () => side.current), groups = d.groups, pick = (v: string) => { setLast(v); setQuery({ p: v || null }); };
  const keys = (e: KeyboardEvent, t: Task) => { if (!e.shiftKey || !e.key.startsWith('Arrow') || e.target !== e.currentTarget) return; e.preventDefault(); const c = at(t), k = cols.findIndex((x) => x.id === c), l = inCol(c), i = l.findIndex((x) => x.id === t.id); if (e.key === 'ArrowLeft' && k) move(t.id, cols[k - 1].id, null); if (e.key === 'ArrowRight' && k < cols.length - 1) move(t.id, cols[k + 1].id, null); if (e.key === 'ArrowUp' && i) move(t.id, c, l[i - 1].id); if (e.key === 'ArrowDown' && i < l.length - 1) move(t.id, c, l[i + 2]?.id ?? null); };
  return <><section className="sec sec-h t-board-h"><Title sub={proj ? `${list.filter((t) => t.done).length} dari ${list.length} tugas selesai${proj.group ? `, kelompok ${proj.group}` : ''}` : `${d.open.length} tugas terbuka dari semua proyek`}>{proj?.name ?? 'Semua tugas'}</Title>
      <div className="row"><Select aria-label="Proyek di papan" value={proj?.id ?? ''} onChange={(e) => pick(e.target.value)}><option value="">Semua proyek</option>{groups.map((g) => g ? <optgroup key={g} label={g}>{d.live.filter((p) => p.group === g).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup> : d.live.filter((p) => !p.group).map((p) => <option key={p.id} value={p.id}>{p.name}</option>))}</Select>{proj && <Btn icon="edit" onClick={() => edit({ ...proj })}>Kolom</Btn>}<Btn icon="plus" onClick={() => edit(freshProject(d.projects.length))}>Proyek</Btn></div></section>
    <div className="board" ref={side} style={{ '--cols': cols.length } as CSSProperties} tabIndex={0} role="region" aria-label="Papan tugas">{cols.map((c) => { const all = inCol(c.id), l = c.done && !full ? all.slice(0, 12) : all; return <section key={c.id} data-zone={c.id} data-sorted="" className={cx('bcol', over?.zone === c.id && 'over', c.done && 'fin')} aria-label={`${c.name}, ${all.length} tugas`}>
      <header><h2>{c.name}</h2><span className="nums">{all.length}</span>{!c.done && <IconBtn icon="plus" size={18} label={`Tambah tugas di ${c.name}`} onClick={() => setAdding(c.id)} />}{c.done && all.length > 0 && <IconBtn icon="box" size={18} label={`Arsipkan ${all.length} yang selesai`} onClick={() => smooth(() => archive(all))} />}</header>
      {adding === c.id && <TaskAdd d={d} small autoFocus preset={{ proj: proj?.id, col: proj ? c.id : c.id === 'todo' ? undefined : c.id }} placeholder="Tugas baru" onDone={() => setAdding(null)} />}
      <ul data-scroll="" data-grow="" className="fade-y">{l.map((t) => <Card key={t.id} t={t} d={d} showProj={!proj} held={held === t.id} vt={vt} grab={grab} keys={keys} moves={cols.filter((x) => x.id !== c.id).map((x) => ({ label: `Pindah ke ${x.name}`, icon: 'right' as const, run: () => move(t.id, x.id, null) }))} />)}</ul>
      {!all.length && !over && <p className="muted small">{c.done ? 'Yang selesai berkumpul di sini.' : 'Geser tugas ke sini.'}</p>}{c.done && all.length > 12 && <Btn small look="quiet" onClick={() => setFull(!full)}>{full ? 'Ringkas' : `Lihat ${all.length - 12} lagi`}</Btn>}</section>; })}</div>
    <p className="muted small t-hint">Geser kartu untuk memindahkan. Di HP, tahan sebentar dulu. Dengan papan ketik: pilih kartu lalu Shift dan panah.</p></>;
}
function Card({ t, d, showProj, held, vt, grab, keys, moves }: { t: Task; d: TaskData; showProj: boolean; held: boolean; vt: boolean; grab: ReturnType<typeof useCards>['grab']; keys: (e: KeyboardEvent, t: Task) => void; moves: { label: string; icon: 'right'; run: () => void }[] }) {
  const k = useTick(t, d.day), kids = d.kids.get(t.id) ?? [], p = d.proj.get(t.proj ?? '');
  return <li data-card={t.id} data-keys="" className={cx('bcard', held && 'held', k.on && 'done')} style={vt ? ({ viewTransitionName: `t-${t.id}` } as CSSProperties) : undefined} tabIndex={0} aria-label={t.title} onPointerDown={(e) => grab(e, t.id)} onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); openTask(t.id, e.currentTarget); } else keys(e, t); }} onClick={(e) => { if (!(e.target as HTMLElement).closest('button,input,label,[popover]')) openTask(t.id, e.currentTarget); }}>
    <div className="bcard-t"><Tick on={k.on} label={`Selesai: ${t.title}`} onChange={k.toggle} /><div className="bcard-b"><span className="t-title"><span className="strike">{t.title}</span></span><Meta t={t} d={d} hideProj={!showProj} /></div><Menu label={`Pilihan ${t.title}`} items={() => [...moves, null, ...quickMenu(t, d)]} /></div>{kids.length > 0 && <i className="bcard-l"><u style={{ transform: `scaleX(${kids.filter((x) => x.done).length / kids.length})`, background: p?.color }} /></i>}</li>;
}
