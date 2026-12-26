import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { clock, durText, fmtDate, relDate, today } from '../../../../shared/dates.ts';
import type { Block } from '../../../../shared/types.ts';
import { drag } from '../../lib/drag.ts';
import { cx, smooth, todoBase } from '../../lib/env.ts';
import { canSplit, openBlock, openTask, split, unlook, use, usePane, usePeek, useTool, WIDE, type Look, type Tool } from '../../lib/pop.ts';
import { go, setQuery, usePath } from '../../lib/router.tsx';
import { act, set, useAll, useSetting } from '../../lib/store.ts';
import { Btn, dockTo, IconBtn, Menu, Tick, useMedia } from '../../lib/ui.tsx';
import { endOf, finishBlock, sendBack, stash, useWeek } from '../college/data.ts';
import { BlockSheet } from '../college/sheets.tsx';
import { byPlan, partsOn, useTasks, type TaskData } from './data.ts';
import { Meta, PartRow, projPage, quickMenu, seatTask, TaskAdd, TaskBody, TaskFoot, TaskRow, TaskSheet, useTick } from './parts.tsx';
import { CopySheet, KindsSheet, PickSheet, SeatSheet } from './tools.tsx';
import './peek.css';

const titleOf = (v: Look, d: TaskData) => (v.k === 'task' ? d.byId.get(v.id)?.title : v.k === 'proj' ? d.proj.get(v.id)?.name : v.k === 'block' ? d.blocks.find((b) => b.id === v.id)?.title : fmtDate(v.id, 'long').replace(/ \d{4}$/, ''));
export const blockTime = (b: Block) => (b.start === undefined ? 'kapan saja' : `${clock(b.start)} sampai ${clock(endOf(b))}`);
export const seatBlock = (b: Block, d: TaskData) => use({ k: 'seats', title: b.title, date: b.date, start: b.start, dur: b.dur ?? 60, skip: b.id, verb: 'Pindahkan ke', apply: (date, start, dur) => smooth(() => act([set('block', b.id, { date, start, dur })], `${b.title}, ${relDate(date, d.day).toLowerCase()} jam ${clock(start)}`)), none: (date) => smooth(() => act([set('block', b.id, { date, start: null })], `${b.title}, ${relDate(date, d.day).toLowerCase()} kapan saja`)) });
/** Where the full page of this thing is. */
function enter(v: Look) { unlook(); if (v.k === 'task') setQuery({ t: v.id }); else if (v.k === 'block') use({ k: 'block', id: v.id }); else go(v.k === 'proj' ? projPage(v.id) : v.id < today() ? `${todoBase}/kalender?h=${v.id}` : `${todoBase}/mendatang#h-${v.id}`); }

function TaskLook({ id, d }: { id: string; d: TaskData }) {
  const t = d.byId.get(id)!, k = useTick(t, d.day), kids = d.kids.get(id) ?? [], p = d.proj.get(t.proj ?? '');
  return <><div className={cx('peek-t', k.on && 'done')}><Tick on={k.on} label={`Selesai: ${t.title}`} onChange={k.toggle} /><h2 className="strike">{t.title}</h2></div><Meta t={t} d={d} />{t.note && <p className="peek-n">{t.note}</p>}
    {kids.length > 0 && <ul className="peek-k">{[...kids].sort((a, b) => +!!a.done - +!!b.done).map((x) => <Kid key={x.id} id={x.id} d={d} />)}</ul>}
    <div className="row">{!t.done && <Btn small icon="seat" onClick={() => { unlook(); seatTask(t, d); }}>Pilih jam</Btn>}{p && <Btn small icon="page" onClick={() => { unlook(); go(projPage(p.id)); }}>{p.name}</Btn>}{t.done && <Btn small icon="box" onClick={() => { unlook(); quickMenu(t, d).find((x) => x?.icon === 'box')?.run(); }}>{t.arc ? 'Keluarkan dari arsip' : 'Arsipkan'}</Btn>}</div></>;
}
function Kid({ id, d }: { id: string; d: TaskData }) { const t = d.byId.get(id)!, k = useTick(t, d.day); return <li className={cx(k.on && 'done')}><Tick on={k.on} label={`Selesai: ${t.title}`} onChange={k.toggle} /><span className="strike">{t.title}</span></li>; }
function BlockLook({ id, d }: { id: string; d: TaskData }) {
  const b = d.blocks.find((x) => x.id === id)!, t = d.byId.get(b.task ?? ''), p = d.proj.get(b.proj ?? '');
  return <><div className={cx('peek-t', b.ok && 'done')}><Tick on={!!b.ok} label={`Selesai: ${b.title}`} onChange={(on) => smooth(() => finishBlock({ blocks: d.blocks, task: d.byId, day: d.day }, b, on))} /><h2 className="strike">{b.title}</h2></div>
    <span className="t-meta"><span className={cx('t-due', b.date === d.day && 'now')}>{relDate(b.date, d.day)}, {blockTime(b)}</span>{b.start !== undefined && <span>{durText(b.dur ?? 60)}</span>}{p && <span className="t-proj"><i className="dot" style={{ '--dc': p.color } as CSSProperties} />{p.name}</span>}{b.place && <span>{b.place}</span>}{b.arc && <span>di arsip</span>}</span>{b.note && <p className="peek-n">{b.note}</p>}
    <div className="row">{!b.arc && <Btn small icon="seat" onClick={() => { unlook(); seatBlock(b, d); }}>Pilih jam</Btn>}<Btn small icon="copy" onClick={() => { unlook(); use({ k: 'copy', tasks: [], blocks: [b], from: b.date, name: b.title }); }}>Duplikat</Btn>{(b.ok || b.arc) && <Btn small icon="box" onClick={() => { unlook(); smooth(() => stash([b], !b.arc)); }}>{b.arc ? 'Keluarkan dari arsip' : 'Arsipkan'}</Btn>}{!b.arc && location.pathname.startsWith('/college') && <Btn small icon="park" onClick={() => { unlook(); smooth(() => act([set('block', b.id, { park: 'jadwal' })], `Diparkir: ${b.title}`)); }}>Parkir dulu</Btn>}<Btn small icon="undo" onClick={() => { unlook(); smooth(() => sendBack({ task: d.byId }, b)); }}>Kembalikan ke daftar</Btn>{t && <Btn small look="quiet" onClick={(e) => { const el = e.currentTarget; openTask(t.id, el); }}>Tugasnya</Btn>}</div></>;
}
function DayLook({ x, d, full }: { x: string; d: TaskData; full?: boolean }) {
  const all = d.shown.filter((t) => t.due === x || (x === d.day && t.due && t.due < x && !t.done)).sort((a, b) => +!!a.done - +!!b.done || byPlan(a, b)), parts = partsOn(d, x), blocks = d.blocks.filter((b) => b.date === x && !b.task && !b.arc).sort((a, b) => (a.start ?? -1) - (b.start ?? -1)), room = full ? 200 : 8;
  return <>{blocks.length > 0 && <ul className="t-blocks">{blocks.slice(0, full ? 60 : 6).map((b) => <li key={b.id}><span className="nums">{b.start === undefined ? 'bebas' : clock(b.start)}</span><button type="button" onClick={(e) => openBlock(b.id, e.currentTarget)}>{b.title}</button><small>{b.start === undefined ? '' : `sampai ${clock(endOf(b))}`}</small></li>)}</ul>}
    {all.length + parts.length > 0 ? <ul className="tlist">{parts.map((p) => <li key={p.b.id}><PartRow p={p} d={d} /></li>)}{all.slice(0, room).map((t) => <li key={t.id}><TaskRow t={t} d={d} hideDue={t.due === x} /></li>)}</ul> : <p className="muted">Belum ada tugas di hari ini.</p>}{all.length > room && <p className="muted small">dan {all.length - room} tugas lagi</p>}
    <TaskAdd key={x} d={d} small preset={{ due: x }} placeholder={`Tambah tugas ${relDate(x, d.day).toLowerCase()}`} /></>;
}
function ProjLook({ id, d, full }: { id: string; d: TaskData; full?: boolean }) {
  const all = d.top.filter((t) => t.proj === id), open = all.filter((t) => !t.done).sort(byPlan), done = all.length - open.length, p = d.proj.get(id)!, room = full ? 300 : 7;
  return <><div className="peek-p"><span>{all.length ? `${done} dari ${all.length} selesai` : 'Belum ada tugas'}</span><i><u style={{ transform: `scaleX(${all.length ? done / all.length : 0})`, background: p.color }} /></i></div>{open.length > 0 && <ul className="tlist">{open.slice(0, room).map((t) => <li key={t.id}><TaskRow t={t} d={d} hideProj /></li>)}</ul>}{open.length > room && <p className="muted small">dan {open.length - room} tugas lagi</p>}<TaskAdd key={id} d={d} small preset={{ proj: id }} placeholder={`Tambah tugas di ${p.name}`} />
    {full && <Btn small onClick={() => go(`${todoBase}/papan?p=${id}`)}>Buka papannya</Btn>}</>;
}
const View = ({ v, d, full }: { v: Look; d: TaskData; full?: boolean }) => (v.k === 'task' ? (full ? <TaskBody t={d.byId.get(v.id)!} d={d} /> : <TaskLook id={v.id} d={d} />) : v.k === 'block' ? <BlockLook id={v.id} d={d} /> : v.k === 'day' ? <DayLook x={v.id} d={d} full={full} /> : <ProjLook id={v.id} d={d} full={full} />);

/** The small preview. It stays on the page, and leads to the full page or to half of the screen. */
function Peek({ v, d }: { v: NonNullable<ReturnType<typeof usePeek>>; d: TaskData }) {
  const ref = useRef<HTMLDivElement>(null), slim = useMedia('(max-width:44rem)'), there = titleOf(v, d) !== undefined, name = titleOf(v, d) ?? ''; useEffect(() => { if (!there) unlook(); }, [there]);
  useLayoutEffect(() => { const p = ref.current!; p.showPopover(); if (!slim) dockTo(p, v.at, 8, true); else { p.style.left = p.style.top = p.style.maxHeight = ''; } ((v.k === 'day' && matchMedia('(pointer:fine)').matches && p.querySelector<HTMLElement>('.tadd input')) || p.querySelector<HTMLElement>('.peek-f button'))?.focus({ preventScroll: true }); }, []);
  if (!there) return null;
  return <div ref={ref} popover="auto" className={cx('peek', slim && 'slim')} role="dialog" aria-label={`Pratinjau ${name}`} onToggle={(e) => { if (e.target === ref.current && (e.nativeEvent as ToggleEvent).newState === 'closed') unlook(v.n); }}>
    <div className="peek-b">{(v.k === 'day' || v.k === 'proj') && <h2>{name}</h2>}<View v={v} d={d} /></div>
    <footer className="peek-f"><Btn small look="ink" onClick={() => enter(v)}>{v.k === 'task' ? 'Buka lengkap' : v.k === 'block' ? 'Buka rincian' : v.k === 'day' ? 'Buka harinya' : 'Buka halaman'}</Btn>{canSplit() && <Btn small icon="split" onClick={() => { unlook(); split({ k: v.k, id: v.id }); }}>Belah layar</Btn>}<span className="grow" />{v.k === 'task' && <Menu label={`Pilihan ${name}`} items={() => quickMenu(d.byId.get(v.id)!, d).map((x) => x && { ...x, run: () => { unlook(); x.run(); } })} />}<IconBtn icon="close" size={18} label="Tutup pratinjau" onClick={() => unlook()} /></footer></div>;
}
/** The right half of a split screen. It keeps its content while the left side moves on. */
function Pane({ v, d }: { v: Look; d: TaskData }) {
  const [w, setW] = useSetting('paneW', 27), [live, setLive] = useState(w), name = titleOf(v, d); useEffect(() => setLive(w), [w]); useEffect(() => { if (name === undefined) split(null); }, [name]);
  useLayoutEffect(() => { const r = document.documentElement; r.dataset.split = '1'; return () => { delete r.dataset.split; r.style.removeProperty('--pane'); }; }, []); useLayoutEffect(() => { document.documentElement.style.setProperty('--pane', `${live}rem`); }, [live]);
  const rem = 16, clampW = (n: number) => Math.round(Math.max(22, Math.min(46, Math.min(n, (innerWidth * 0.55) / rem)))), size = (e: PointerEvent<HTMLElement>) => { let n = live; drag(e, { now: true, start: () => undefined, move: (x) => setLive((n = clampW((innerWidth - x) / rem))), end: (ok) => (ok ? setW(n) : setLive(w)) }); }, keys = (e: KeyboardEvent) => { const by = { ArrowLeft: 2, ArrowRight: -2 }[e.key]; if (by) { e.preventDefault(); setW(clampW(w + by)); } };
  if (name === undefined) return null; const t = v.k === 'task' ? d.byId.get(v.id) : undefined;
  return <aside className="pane" aria-label={`Layar kanan: ${name}`}><div className="pane-size" role="separator" aria-orientation="vertical" aria-label="Lebar layar kanan" aria-valuenow={live} aria-valuemin={22} aria-valuemax={46} tabIndex={0} onPointerDown={size} onKeyDown={keys} />
    <header>{v.k === 'task' ? <h2 className="pane-k">Tugas</h2> : <h2>{name}</h2>}<IconBtn icon="page" label={v.k === 'task' || v.k === 'block' ? 'Buka sebagai panel' : 'Buka halamannya'} onClick={() => { if (v.k === 'task' || v.k === 'block') split(null); enter(v); }} /><IconBtn icon="close" label="Tutup layar kanan" onClick={() => split(null)} /></header>
    <div className="pane-b" key={`${v.k}${v.id}`}><View v={v} d={d} full /></div>{t && <footer><TaskFoot t={t} d={d} onGone={(n) => (n ? split({ k: 'task', id: n }) : d.byId.has(t.id) ? undefined : split(null))} /></footer>}</aside>;
}
function BlockTool({ id, open }: { id: string; open: boolean }) { const blocks = useAll('block'), cats = useAll('cat'), b = blocks.find((x) => x.id === id), last = useRef<Block | undefined>(undefined); if (b && open) last.current = b; const src = useMemo(() => last.current ?? null, [id, open]), w = useWeek(src?.date ?? '2026-01-01'); return <BlockSheet w={w} src={open ? src : null} cats={cats} onClose={() => use(null)} />; }
function Tools({ d }: { d: TaskData }) {
  const now = useTool(), kept = useRef<Tool | null>(null); if (now) kept.current = now; const t = now ?? kept.current; if (!t) return null; const open = !!now; // stays mounted while it leaves
  return t.k === 'seats' ? <SeatSheet d={d} src={t} open={open} /> : t.k === 'copy' ? <CopySheet d={d} src={t} open={open} /> : t.k === 'pick' ? <PickSheet d={d} src={t} open={open} /> : t.k === 'kinds' ? <KindsSheet d={d} open={open} /> : <BlockTool id={t.id} open={open} />;
}
export default function Overlays() {
  const d = useTasks(), v = usePeek(), pane = usePane(), wide = useMedia(WIDE), { path, query } = usePath(), sheet = query.get('t'); useEffect(() => unlook(), [path, sheet]);
  return <><TaskSheet d={d} /><Tools d={d} />{pane && wide && <Pane v={pane} d={d} />}{v && <Peek key={v.n} v={v} d={d} />}</>;
}
