import { useMemo, useState, type CSSProperties } from 'react';
import type { Project, Task } from '../../../../shared/types.ts';
import { cx, smooth } from '../../lib/env.ts';
import { useCards } from '../../lib/drag.ts';
import { openTask, use } from '../../lib/pop.ts';
import { A } from '../../lib/router.tsx';
import { useSetting } from '../../lib/store.ts';
import { Btn, Empty, IconBtn, Menu, Seg, Tick } from '../../lib/ui.tsx';
import { change, type TaskData } from '../todo/data.ts';
import { FilterBar, isOn, narrow, useFilter } from '../todo/filter.tsx';
import { freshProject, Meta, projPage, ProjectSheet, quickMenu, TaskAdd, useTick } from '../todo/parts.tsx';
import type { WeekData } from './data.ts';

/** The wall of lists from the spreadsheet: every project with what is still open in it. */
export function Lists({ d: whole, w }: { d: TaskData; w: WeekData }) {
  const [f, setF] = useFilter(), d = useMemo(() => narrow(whole, f), [whole, f.q, f.k]), find = isOn(f), [only, setOnly] = useSetting<'semua' | 'minggu'>('wallOnly', 'semua'), [edit, setEdit] = useState<Project | null>(null), groups = d.groups.filter((g) => d.live.some((p) => (p.group ?? '') === g) && (!find || d.open.some((t) => t.proj && d.proj.has(t.proj) && (d.proj.get(t.proj)!.group ?? '') === g))), loose = d.open.filter((t) => !t.proj), week = (t: Task) => only === 'semua' || (!!t.due && t.due <= w.to) || w.mine.some((b) => b.task === t.id);
  const { held, over, grab } = useCards((id, zone) => { const t = d.byId.get(id), p = d.proj.get(zone); if (t && (t.proj ?? '-') !== zone) smooth(() => change(t, { proj: p ? p.id : null, col: null }, `${t.title} ke ${p?.name ?? 'tanpa proyek'}`)); });
  const card = (p: Project | null, l: Task[]) => { const all = d.top.filter((t) => (p ? t.proj === p.id : !t.proj)), ok = all.filter((t) => t.done).length, id = p?.id ?? '-', show = l.filter(week); return <section key={id} data-zone={id} className={cx('wall-c', over?.zone === id && 'over')} aria-label={p?.name ?? 'Tanpa proyek'}>
    <header style={{ '--dc': p?.color } as CSSProperties}><h3>{p ? <A href={projPage(p.id)}>{p.name}</A> : 'Tanpa proyek'}</h3><small className="nums">{ok ? `${ok} dari ${all.length}` : all.length || ''}</small>{p && <IconBtn icon="edit" size={16} label={`Ubah ${p.name}`} onClick={() => setEdit({ ...p })} />}</header>
    <ul data-grow="">{show.map((t) => <Item key={t.id} t={t} d={d} held={held === t.id} grab={grab} />)}</ul>{!show.length && <p className="muted small">{l.length ? `${l.length} tugas, tidak ada untuk minggu ini.` : ok ? 'Semua selesai.' : 'Masih kosong.'}</p>}<TaskAdd d={d} small preset={{ proj: p?.id }} placeholder="Tambah" /></section>; };
  return <div className="wrap wall"><div className="sec-h"><div><h2>Semua daftar</h2><p>Geser tugas ke daftar lain untuk memindahkannya. Nama proyek membuka halamannya.</p></div><Seg label="Yang ditampilkan" value={only} options={[['semua', 'Semua'], ['minggu', 'Minggu ini']]} onChange={setOnly} /><Btn icon="edit" onClick={() => use({ k: 'kinds' })}>Atur jenis</Btn><Btn icon="plus" onClick={() => setEdit(freshProject(d.projects.length))}>Daftar baru</Btn></div>
    <FilterBar d={whole} f={f} set={setF} hits={find ? d.open.length : undefined} />{find && !d.open.length && <Empty title="Tidak ada tugas yang cocok">Ganti kata carinya atau pilih kategori lain.</Empty>}
    {groups.map((g) => { const l = d.live.filter((p) => (p.group ?? '') === g && (!find || d.open.some((t) => t.proj === p.id))); return <section key={g || 'x'} className="wall-g"><h2>{g || 'Lainnya'}</h2><div className={cx('wall-m', !!g && l.length === 1 && 'solo')}>{l.map((p) => card(p, d.open.filter((t) => t.proj === p.id)))}{!g && (!find || loose.length > 0) && card(null, loose)}</div></section>; })}{!groups.includes('') && (!find || loose.length > 0) && <section className="wall-g"><h2>Lainnya</h2><div className="wall-m">{card(null, loose)}</div></section>}
    {!d.live.length && <Empty title="Belum ada daftar" action={<Btn look="solid" onClick={() => setEdit(freshProject(0))}>Buat daftar pertama</Btn>}>Satu daftar untuk tiap proyek, lomba, atau kursus. Isinya sama dengan yang tampil di Todolist.</Empty>}<ProjectSheet d={d} src={edit} stay onClose={() => setEdit(null)} /></div>;
}
function Item({ t, d, held, grab }: { t: Task; d: TaskData; held: boolean; grab: ReturnType<typeof useCards>['grab'] }) { const k = useTick(t, d.day); return <li data-card={t.id} className={cx('wall-i', held && 'held', k.on && 'done')} onPointerDown={(e) => grab(e, t.id)}><Tick on={k.on} label={`Selesai: ${t.title}`} onChange={k.toggle} /><button type="button" className="t-body" onClick={(e) => openTask(t.id, e.currentTarget)}><span className="t-title"><span className="strike">{t.title}</span></span><Meta t={t} d={d} hideProj /></button><Menu label={`Pilihan ${t.title}`} items={() => quickMenu(t, d)} size={18} /></li>; }
