import type { CSSProperties, PointerEvent } from 'react';
import { clock, DAY_NAMES, durText, relDate, weekday } from '../../../../shared/dates.ts';
import type { Block } from '../../../../shared/types.ts';
import { cx, smooth } from '../../lib/env.ts';
import { Icon } from '../../lib/icons.tsx';
import { use } from '../../lib/pop.ts';
import { act, del, set } from '../../lib/store.ts';
import { Menu } from '../../lib/ui.tsx';
import { blockColor, sendBack, type WeekData } from './data.ts';

/** What is in the hand, as far as the parking place cares. */
type Held = { id: string; kind: string; to?: 'park' | 'list' } | null;
type Props = { w: WeekData; hold: Held; grab: (e: PointerEvent<HTMLElement>, b: Block) => void };
const from = (b: Block) => (b.park === 'jadwal' ? `dari ${DAY_NAMES[weekday(b.date)].toLowerCase()} ${+b.date.slice(8)}${b.start === undefined ? '' : `, ${clock(b.start)}`}` : durText(b.dur ?? 60));
const extra = (b: Block, w: WeekData) => { const due = w.task.get(b.task ?? '')?.due; return due ? `, tenggat ${relDate(due, w.day).toLowerCase()}` : ''; };
function Item({ b, w, held, grab }: { b: Block; w: WeekData; held: boolean; grab: Props['grab'] }) {
  const seat = () => use({ k: 'seats', title: b.title, date: b.date < w.day ? w.day : b.date, start: b.start, dur: b.dur ?? 60, skip: b.id, apply: (date, start, dur) => smooth(() => act([set('block', b.id, { date, start, dur, park: null })], `${b.title}, ${relDate(date, w.day).toLowerCase()} jam ${clock(start)}`)), none: (date) => smooth(() => act([set('block', b.id, { date, start: null, park: null })], `${b.title}, ${relDate(date, w.day).toLowerCase()} kapan saja`)) });
  return <li data-b={b.id} className={cx('park-i', held && 'held')} style={{ '--bc': blockColor(b, w.proj) } as CSSProperties} onPointerDown={(e) => grab(e, b)}><button type="button" className="park-t" onClick={seat} title="Pilih jamnya"><b>{(w.task.get(b.task ?? '')?.pri ?? 0) > 1 && <Icon n="flag" size={13} className="wk-pri" />}{b.title}</b><small>{from(b)}{extra(b, w)}</small></button><Menu label={`Pilihan ${b.title}`} size={17} items={() => [{ label: 'Pilih jam', icon: 'seat', run: seat }, ...(b.park === 'jadwal' ? [{ label: 'Kembali ke tempat semula', icon: 'undo' as const, run: () => smooth(() => act([set('block', b.id, { park: null })], `${b.title} kembali ke tempat semula`)) }] : []), { label: 'Kembalikan ke daftar tugas', icon: 'todo', run: () => smooth(() => sendBack(w, b)) }, null, { label: 'Hapus', icon: 'trash', danger: true, run: () => smooth(() => act([del('block', b.id)], `Dihapus: ${b.title}`)) }]} /></li>;
}
/** A place to put something down while deciding. It stays when another week is opened. */
export function Park({ w, hold, grab }: Props) {
  const l = w.parked; return <section data-drop="park" className={cx('park', hold?.to === 'park' && 'over', hold && 'open')}><h2>Parkir sementara</h2>{l.length > 0 && <ul>{l.map((b) => <Item key={b.id} b={b} w={w} held={hold?.id === b.id} grab={grab} />)}</ul>}{!l.length && <p className="muted small">Belum yakin mau ditaruh di mana? Lepas di sini dulu.</p>}</section>;
}
/** The same on small screens, where the side column is far below the schedule. */
export function ParkBar({ w, hold, grab }: Props) {
  const l = w.parked, moving = hold && ['block', 'task'].includes(hold.kind); if (!l.length && !moving) return null;
  return <div className={cx('parkbar', moving && 'moving')} role="group" aria-label="Parkir sementara">{l.length > 0 && <><b className="parkbar-n">Parkir {l.length}</b><ul>{l.map((b) => <Item key={b.id} b={b} w={w} held={hold?.id === b.id} grab={grab} />)}</ul></>}{moving && <div className="parkbar-d"><span data-drop="park" className={cx(hold.to === 'park' && 'over')}>Parkir dulu</span>{hold.kind === 'block' && <span data-drop="list" className={cx(hold.to === 'list' && 'over')}>Ke daftar tugas</span>}</div>}</div>;
}
