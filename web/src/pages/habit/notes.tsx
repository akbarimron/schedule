import type { Day, Metric } from '../../../../shared/types.ts';
import { act, set, useAll } from '../../lib/store.ts';
import { Field, LiveInput, Switch } from '../../lib/ui.tsx';
export function MetricField({ m, day, date }: { m: Metric; day?: Day; date: string }) {
  const v = day?.m?.[m.id], put = (x: string | number | boolean | null) => act([set('day', date, { m: { [m.id]: x } as never })], m.name, true);
  if (m.type === 'yes') return <div className="field"><Switch label={m.name} on={v === true} onChange={(x) => put(x || null)} /></div>;
  if (m.type === 'scale') { const lo = m.min ?? 1, hi = m.max ?? 5; return <fieldset className="scale"><legend>{m.name}</legend><div>{Array.from({ length: Math.min(11, hi - lo + 1) }, (_, i) => lo + i).map((n) => <button type="button" key={n} aria-pressed={v === n} className={typeof v === 'number' && n <= v ? 'on' : ''} onClick={() => put(v === n ? null : n)}>{n}</button>)}</div></fieldset>; }
  return <Field label={m.unit ? `${m.name} (${m.unit})` : m.name}><LiveInput value={v === undefined ? '' : String(v)} inputMode={m.type === 'number' ? 'decimal' : 'text'} onSave={(x) => { if (!x) put(null); else if (m.type === 'number') { const n = Number(x.replace(',', '.')); if (Number.isFinite(n)) put(n); } else put(x.slice(0, 500)); }} /></Field>;
}
export function Notes({ date, day }: { date: string; day?: Day }) {
  const metrics = useAll('metric').filter((m) => !m.off), save = (v: Parameters<typeof set<'day'>>[2], l: string) => act([set('day', date, v)], l, true);
  return <section className="sec notes" aria-label="Catatan hari ini"><Field label="Yang paling diingat dari hari ini"><LiveInput key={`h${date}`} value={day?.hi ?? ''} maxLength={300} onSave={(x) => save({ hi: x || null }, 'Sorotan hari')} /></Field>
    <div className="field rate"><label htmlFor="rate" className="field-l">Nilai hari ini</label><div><input id="rate" type="range" min={0} max={100} step={5} value={day?.rate ?? 50} style={{ ['--v' as string]: `${day?.rate ?? 0}%` }} data-empty={day?.rate === undefined || undefined} onChange={(e) => save({ rate: +e.target.value }, 'Nilai hari')} aria-valuetext={day?.rate === undefined ? 'belum dinilai' : `${day.rate} dari 100`} /><output className="nums strong">{day?.rate ?? 'belum'}</output></div></div>
    {metrics.map((m) => <MetricField key={m.id + date} m={m} day={day} date={date} />)}
    <Field label="Jurnal" className="wide"><LiveInput key={`j${date}`} area value={day?.jr ?? ''} onSave={(x) => save({ jr: x.slice(0, 19_000) || null }, 'Jurnal')} /></Field></section>;
}
