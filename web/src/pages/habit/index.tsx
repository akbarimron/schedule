import { useMemo, useState, type FormEvent, type PointerEvent } from 'react';
import { hourOps } from '../../../../shared/actions.ts';
import { dayScore, filled, levelOf, SLOTS } from '../../../../shared/calc.ts';
import { addDays, fmtDate, isDate, nowMin, today } from '../../../../shared/dates.ts';
import { parseHours } from '../../../../shared/parse.ts';
import { newId } from '../../../../shared/schema.ts';
import type { Cat } from '../../../../shared/types.ts';
import { drag, landed, lift, type Lift } from '../../lib/drag.ts';
import { plainly } from '../../lib/env.ts';
import { setQuery, usePath } from '../../lib/router.tsx';
import { act, del, notify, set, useAll, useOne, useSetting } from '../../lib/store.ts';
import { Btn, Field, IconBtn, Input, Menu, Num, Sheet, Tabs, Title } from '../../lib/ui.tsx';
import { Graphs } from './graphs.tsx';
import { Month } from './month.tsx';
import { Notes } from './notes.tsx';
import { Brushes, chip, fromHabit, HourLine, paint, useCats, useLevels } from './parts.tsx';
import { Routines } from './routines.tsx';
import { Setup } from './setup.tsx';
import './habit.css';

export default function Habit() {
  const { path, query } = usePath(), tab = path.split('/')[2] ?? '', q = query.get('d'), date = isDate(q) ? q : today(), cats = useCats(), days = useAll('day'), day = useOne('day', date), tpls = useAll('dtpl'), [levels] = useLevels();
  const [brushId, setBrush] = useSetting<string>('brush', ''), [half, setHalf] = useSetting<boolean>('half', false), moving = brushId === '+', [aim, setAim] = useState<{ h: number; c: Cat } | null>(null), brush: Cat | null | undefined = moving ? undefined : brushId === '-' ? null : cats.map.get(brushId) ?? cats.live[0], [text, setText] = useState(''), [naming, setNaming] = useState<string | null>(null);
  const setDate = (d: string) => setQuery({ d: d === today() ? null : d }), read = useMemo(() => (text.trim() ? parseHours(text, cats.live) : null), [text, cats.live]), at = date === today() ? nowMin() : undefined;
  const ghost = useMemo(() => { const g: Record<string, string> = {}; if (read) for (const op of hourOps(read.items, date, at)) if (op.o === 'set' && op.i === date) Object.assign(g, op.v.c); if (aim) g[aim.h * 2] = g[aim.h * 2 + 1] = aim.c.id; return g; }, [read, date, at, aim]);
  /** An activity can be pulled straight onto an hour of the day, or onto a box in the month. */
  const carryCat = (e: PointerEvent<HTMLElement>, c: Cat) => { let g: Lift | null = null, h: number | null = null, box: HTMLElement | null = null; const el = e.currentTarget; drag(e, { start: () => { g = lift(chip(c, c.name), e.clientX, e.clientY, { box: new DOMRect(e.clientX - 50, e.clientY - 22, 100, 44) }); }, move: (x, y) => { g?.to(x, y); const u = document.elementFromPoint(x, y), a = u?.closest<HTMLElement>('[data-h]'); box = a ?? u?.closest<HTMLElement>('[data-c]') ?? null; const n = a ? +a.dataset.h! : null; if (n !== h) { h = n; setAim(n === null ? null : { h: n, c }); } }, end: (ok) => { const [d, k] = box?.dataset.c?.split('/') ?? [date, h]; plainly(() => { setAim(null); if (ok && box) paint(d as string, { [+k! * 2]: c.id, [+k! * 2 + 1]: c.id }, `${c.name} di jam ${String(k).padStart(2, '0')}`); }); g?.land((ok && box ? box.querySelector('.hc-b') ?? box : el).getBoundingClientRect()); if (ok && box) landed(box, 160); } }); };
  const score = dayScore(day, cats.map), hours = filled(day), level = levelOf(score, levels);
  const write = (e: FormEvent) => { e.preventDefault(); if (!read?.items.length) { notify('Jamnya belum terbaca. Contoh: tidur 22-5, kuliah 8-10.', { tone: 'error' }); return; } act(hourOps(read.items, date, at), `${read.items.length} kegiatan ${date === today() ? 'hari ini' : fmtDate(date, 'short')}`); setText(''); };
  const copyFrom = (from: string, label: string) => { const c = days.find((d) => d.id === from)?.c; if (!c) { notify(`${label} belum ada isinya.`); return; } const v = Object.fromEntries(Object.entries(c).filter(([s]) => !day?.c?.[s])); if (!Object.keys(v).length) { notify('Semua jam sudah terisi, tidak ada yang disalin.'); return; } paint(date, v, `Disalin dari ${label.toLowerCase()}`); };
  const guess = () => { const v = fromHabit(date, days), n = Object.keys(v).length / 2; if (!n) { notify('Tidak ada jam kosong yang polanya cukup jelas.'); return; } paint(date, v, `${n} jam diisi dari kebiasaan`); };
  return <><div className="sub"><div className="wrap"><Tabs label="Bagian Habit" active={tab ? `/habit/${tab}` : '/habit'} items={[['/habit', 'Bulan'], ['/habit/rutinitas', 'Rutinitas'], ['/habit/grafik', 'Grafik'], ['/habit/atur', 'Atur']]} /></div></div>
  {!tab && <section className="band day-band" aria-label="Hari yang diisi"><div className="wrap">
    <div className="day-h"><Title sub={`${hours} dari 24 jam terisi`}>{fmtDate(date, 'long').replace(` ${date.slice(0, 4)}`, '')}</Title>
      <div className="row"><IconBtn icon="left" label="Hari sebelumnya" onClick={() => setDate(addDays(date, -1))} /><IconBtn icon="right" label="Hari berikutnya" onClick={() => setDate(addDays(date, 1))} />{date !== today() && <Btn look="quiet" onClick={() => setDate(today())}>Hari ini</Btn>}</div>
      <p className="score" aria-label={`Skor ${score}, ${level.label}`}><b><Num v={score} /></b><span>{hours ? level.label : 'Belum diisi'}</span></p></div>
    <HourLine date={date} day={day} brush={brush} half={half} moving={moving} ghost={ghost} cats={cats} />
    <Brushes cats={cats.live} brush={brush} moving={moving} onPick={(c) => setBrush(c ? c.id : '-')} onMove={() => setBrush('+')} onCarry={carryCat} />{moving && <p className="miss">Tarik kegiatan di baris jam ke jam lain. Yang tergeser mengisi tempat yang ditinggalkan. Lewat papan ketik: Alt dengan panah kiri atau kanan.</p>}
    <div className="day-f"><form onSubmit={write} className="say"><input value={text} onChange={(e) => setText(e.target.value)} aria-label="Tulis kegiatan dengan jamnya" placeholder="Atau tulis: tidur 22-5, kuliah 8-10, belajar 10-12" autoComplete="off" /><Btn type="submit" look="solid" disabled={!read?.items.length}>Isi</Btn></form>
      <Btn onClick={guess}>Isi dari kebiasaan</Btn><Menu label="Pilihan lain untuk hari ini" items={[{ label: 'Salin jam kosong dari kemarin', icon: 'copy', run: () => copyFrom(addDays(date, -1), 'Kemarin') }, { label: 'Salin dari hari yang sama minggu lalu', icon: 'copy', run: () => copyFrom(addDays(date, -7), 'Minggu lalu') }, ...tpls.map((t) => ({ label: `Pakai templat ${t.name}`, icon: 'download' as const, run: () => t.c && paint(date, t.c, `Templat ${t.name} dipakai`) })), { label: 'Simpan hari ini sebagai templat', icon: 'plus', off: !hours, run: () => setNaming('') }, null, { label: half ? 'Isi per jam' : 'Isi per 30 menit', icon: 'clock', run: () => setHalf(!half) }, { label: 'Kosongkan semua jam', icon: 'trash', danger: true, off: !hours, run: () => paint(date, Object.fromEntries(Array.from({ length: SLOTS }, (_, i) => [i, null])), 'Semua jam dikosongkan') }]} /></div>
    {read && read.missed.length > 0 && <p className="miss">Belum dikenali: {read.missed.join(', ')}</p>}{half && <p className="miss">Mode 30 menit menyala. Setengah kiri tiap kotak untuk menit 00, setengah kanan untuk menit 30.</p>}
  </div></section>}
  <div className="wrap" key={tab}>{tab === 'rutinitas' ? <Routines date={date} onDate={setDate} /> : tab === 'grafik' ? <Graphs cats={cats} /> : tab === 'atur' ? <Setup cats={cats} /> : <><Notes date={date} day={day} /><Month date={date} onDate={(d) => { setDate(d); scrollTo({ top: 0, behavior: 'smooth' }); }} brush={brush} moving={moving} half={half} cats={cats} /></>}</div>
  <Sheet open={naming !== null} onClose={() => setNaming(null)} title="Simpan sebagai templat" foot={<Btn look="solid" disabled={!naming?.trim()} onClick={() => { act([set('dtpl', newId(), { name: naming!.trim(), c: day?.c ?? {}, sort: tpls.length })], 'Templat disimpan'); setNaming(null); }}>Simpan templat</Btn>}>
    <p>Semua jam yang terisi pada {fmtDate(date, 'mid')} disimpan, lalu bisa dipakai di hari lain lewat menu yang sama.</p><Field label="Nama templat" hint="Misalnya hari kuliah penuh atau hari libur"><Input value={naming ?? ''} onChange={(e) => setNaming(e.target.value)} /></Field>
    {tpls.length > 0 && <><h3>Templat yang ada</h3><ul className="list">{tpls.map((t) => <li key={t.id} className="row"><span className="grow strong">{t.name}</span><IconBtn icon="trash" label={`Hapus templat ${t.name}`} onClick={() => act([del('dtpl', t.id)], `Templat ${t.name} dihapus`)} /></li>)}</ul></>}</Sheet></>;
}
