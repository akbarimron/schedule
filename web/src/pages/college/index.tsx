import { useMemo, useState } from 'react';
import { dec } from '../../../../shared/money.ts';
import { addDays, diffDays, isDate, MONTH_NAMES, startOfWeek, today } from '../../../../shared/dates.ts';
import { ics } from '../../../../shared/plan.ts';
import { newId } from '../../../../shared/schema.ts';
import type { WeekTpl } from '../../../../shared/types.ts';
import { smooth } from '../../lib/env.ts';
import { openQuick } from '../../lib/quick-state.tsx';
import { setQuery, usePath } from '../../lib/router.tsx';
import { act, del, notify, set, useAll } from '../../lib/store.ts';
import { Btn, download, Field, IconBtn, Input, LiveInput, Menu, Sheet, Tabs, Title } from '../../lib/ui.tsx';
import { useTasks } from '../todo/data.ts';
import { use as openTool } from '../../lib/pop.ts';
import { asTpl, copyOps, stash, toHabit, useWeek, type WeekData } from './data.ts';
import { Lists } from './lists.tsx';
import { PlanSheet } from './sheets.tsx';
import { Week } from './week.tsx';
import './college.css';

export const weekName = (a: string, b: string) => `${+a.slice(8)}${a.slice(5, 7) === b.slice(5, 7) ? '' : ` ${MONTH_NAMES[+a.slice(5, 7) - 1]}`} sampai ${+b.slice(8)} ${MONTH_NAMES[+b.slice(5, 7) - 1]}`;
const when = (w: WeekData) => { const n = Math.round(diffDays(startOfWeek(w.day, w.first), w.from) / 7); return n === 0 ? 'Minggu ini' : n === 1 ? 'Minggu depan' : n === -1 ? 'Minggu lalu' : n > 0 ? `${n} minggu lagi` : `${-n} minggu lalu`; };
export default function College() {
  const { path, query } = usePath(), tab = path.split('/')[2] ?? '', q = query.get('d'), date = isDate(q) ? q : today(), w = useWeek(date), t = useTasks(), tpls = useAll('wtpl'), days = useAll('day'), cats = useAll('cat');
  const [plan, setPlan] = useState(false), [tplOpen, setTplOpen] = useState(false), [name, setName] = useState(''), goTo = (d: string) => setQuery({ d: d === today() ? null : d }), timed = w.every.filter((b) => b.start !== undefined), hours = timed.reduce((a, b) => a + (b.dur ?? 60), 0) / 60, done = w.every.filter((b) => b.ok).length;
  const prev = useMemo(() => w.blocks.filter((b) => b.date >= addDays(w.from, -7) && b.date < w.from), [w.blocks, w.from]);
  const copyPrev = () => { const ops = copyOps(prev.map((b) => ({ b, date: addDays(b.date, 7) })), w.mine, w.task); if (!ops.length) { notify(prev.length ? 'Semua jadwal minggu lalu sudah ada di minggu ini.' : 'Minggu lalu belum ada jadwalnya.'); return; } smooth(() => act(ops, `${ops.length} jadwal disalin dari minggu sebelumnya`)); };
  const use = (x: WeekTpl) => { const ops = copyOps(x.blocks.map(({ day, ...b }) => ({ b: { ...b, date: w.days[day] }, date: w.days[day] })), w.mine); if (!ops.length) { notify(`Isi templat ${x.name} sudah ada di minggu ini.`); return; } smooth(() => act(ops, `Templat ${x.name} dipakai, ${ops.length} jadwal`)); setTplOpen(false); };
  const fill = () => { const r = toHabit(w, days, cats); if (!r.ops.length) { notify(r.lost.length ? `Kategorinya belum dikenali: ${r.lost.slice(0, 3).join(', ')}. Pilih kategori Habit di rincian jadwalnya.` : 'Tidak ada jam kosong di Habit yang bisa diisi dari jadwal ini.'); return; } act(r.ops, `${r.hours} jam masuk ke Habit${r.lost.length ? `, ${r.lost.length} kegiatan dilewati karena tanpa kategori` : ''}`); };
  return <><div className="sub"><div className="wrap wk-bar"><Tabs label="Bagian College" active={tab ? `/college/${tab}` : '/college'} items={[['/college', 'Jadwal'], ['/college/daftar', 'Daftar']]} />{tab !== 'daftar' && <div className="wk-nav"><IconBtn icon="left" label="Minggu sebelumnya" onClick={() => goTo(addDays(date, -7))} /><b aria-live="polite">{when(w)}</b><IconBtn icon="right" label="Minggu berikutnya" onClick={() => goTo(addDays(date, 7))} /></div>}</div></div>
  {tab !== 'daftar' && <section className="band wk-band" aria-label="Minggu yang dibuka"><div className="wrap">
    <div className="wk-top"><Title sub={w.every.length ? `${dec(Math.round(hours * 10) / 10)} jam terjadwal, ${done} dari ${w.every.length} sudah selesai.${w.gone.length ? ` ${w.gone.length} di arsip.` : ''}` : 'Belum ada jadwal.'}>{weekName(w.from, w.to)}</Title>{(w.day < w.from || w.day > w.to) && <Btn onClick={() => goTo(w.day)}>Kembali ke minggu ini</Btn>}</div>
    <LiveInput key={w.from} className="wk-focus" aria-label="Fokus minggu ini" placeholder="Tulis satu fokus untuk minggu ini" maxLength={160} value={w.note?.focus ?? ''} onSave={(v) => act([set('week', w.note?.id ?? w.from, { focus: v || null })], 'Fokus minggu disimpan', true)} />
    <div className="wk-act"><Btn onClick={copyPrev}>Salin minggu lalu</Btn><Btn onClick={() => setPlan(true)}>Isi dari tugas</Btn><Menu label="Pilihan lain untuk minggu ini" items={[{ label: 'Susun dengan AI', icon: 'mic', run: () => openQuick({ mode: 'ask', week: w.from, text: `Susun jadwal minggu ${weekName(w.from, w.to)} dari tugas saya yang belum selesai. Jangan ubah yang sudah ada.` }) }, { label: 'Templat minggu', icon: 'copy', run: () => setTplOpen(true) }, { label: 'Isi Habit dari jadwal ini', icon: 'habit', off: !timed.length || !cats.length, run: fill }, { label: 'Unduh untuk Google Calendar', icon: 'download', off: !w.every.length, run: () => download(`jadwal-${w.from}.ics`, ics(w.every), 'text/calendar') }, { label: 'Arsipkan semua yang selesai', icon: 'box', off: !w.mine.some((b) => b.ok), run: () => smooth(() => stash(w.mine.filter((b) => b.ok))) }, null, { label: 'Kosongkan minggu ini', icon: 'trash', danger: true, off: !w.mine.length, run: () => smooth(() => act(w.mine.map((b) => del('block', b.id)), `${w.mine.length} jadwal dihapus`)) }]} /></div></div></section>}
    {tab === 'daftar' ? <Lists d={t} w={w} /> : <Week w={w} t={t} date={date} goTo={goTo} edit={(b) => openTool({ k: 'block', id: b.id })} habit={days} cats={cats} copyPrev={copyPrev} />}
    <PlanSheet w={w} t={t} open={plan} onClose={() => setPlan(false)} />
    <Sheet open={tplOpen} onClose={() => setTplOpen(false)} title="Templat minggu"><p>Simpan susunan minggu yang sering terulang, lalu pakai lagi kapan saja. Memakai templat tidak menghapus jadwal yang sudah ada.</p>{tpls.length > 0 ? <ul className="list">{tpls.map((x) => <li key={x.id} className="row"><span className="grow"><b className="strong">{x.name}</b> <small className="muted">{x.blocks.length} jadwal</small></span><Btn small onClick={() => use(x)}>Pakai</Btn><IconBtn icon="trash" label={`Hapus templat ${x.name}`} onClick={() => act([del('wtpl', x.id)], `Templat ${x.name} dihapus`)} /></li>)}</ul> : <p className="muted">Belum ada templat.</p>}
      <form className="wk-tpl" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; act([set('wtpl', newId(), { name: name.trim(), sort: tpls.length, blocks: w.every.map((b) => asTpl(b, w.first)) })], `Templat ${name.trim()} disimpan`); setName(''); }}><Field label="Simpan minggu yang sedang dibuka" hint={`${w.every.length} jadwal, ${weekName(w.from, w.to)}`}><Input value={name} maxLength={60} placeholder="Minggu kuliah biasa" onChange={(e) => setName(e.target.value)} /></Field><Btn type="submit" look="solid" disabled={!name.trim() || !w.every.length}>Simpan templat</Btn></form></Sheet></>;
}
