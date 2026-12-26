import { useMemo, useState, type FormEvent } from 'react';
import { txAction } from '../../../../shared/actions.ts';
import { rp } from '../../../../shared/money.ts';
import { parseTx } from '../../../../shared/parse.ts';
import type { Tx } from '../../../../shared/types.ts';
import { cx } from '../../lib/env.ts';
import { openQuick } from '../../lib/quick-state.tsx';
import { A, usePath } from '../../lib/router.tsx';
import { act, notify, setting } from '../../lib/store.ts';
import { Btn, IconBtn, Num, Tabs } from '../../lib/ui.tsx';
import { useMoney, type MoneyData } from './data.ts';
import { Debts } from './debts.tsx';
import { TxSheet } from './forms.tsx';
import { Overview } from './overview.tsx';
import { PlanTable } from './plan.tsx';
import { MoneySetup } from './setup.tsx';
import { Ledger } from './ledger.tsx';
import './planner.css';

/** All the money as one thick line. Hatched parts already have an owner. */
function MoneyLine({ d }: { d: MoneyData }) {
  const { m } = d, total = Math.max(m.liquid, m.owed + m.saved, 1), parts = ([['free', Math.max(0, m.free), 'Bebas dipakai', undefined], ['debts', m.debts, 'Untuk hutang dan biaya', '/planner/kewajiban'], ['hold', m.hold, 'Titipan orang lain', '/planner/kewajiban'], ['saved', m.saved, 'Ditandai tabungan', '/planner/rencana']] as const).filter(([, n]) => n > 0);
  return <div className="mline"><div className="mline-b" role="img" aria-label={parts.map(([, n, t]) => `${t} ${rp(n)}`).join(', ')}>{parts.map(([k, n]) => <i key={k} className={k} style={{ width: `${(n / total) * 100}%` }} />)}</div>
    <dl>{parts.map(([k, n, t, href]) => <div key={k}><dt><i className={k} />{href ? <A href={href}>{t}</A> : t}</dt><dd className="nums">{rp(n)}</dd></div>)}{m.lend > 0 && <div><dt><i className="lend" /><A href="/planner/kewajiban">Belum masuk, piutang</A></dt><dd className="nums">{rp(m.lend)}</dd></div>}</dl></div>;
}
function OneLine({ d }: { d: MoneyData }) {
  const [text, setText] = useState(''), past = useMemo(() => d.txs.slice(-300).reverse(), [d.txs]);
  const got = useMemo(() => (text.trim() ? parseTx(text, { wallets: d.live, cats: d.tcats.filter((c) => !c.off), past, base: d.day, defWallet: setting('defWallet', '') || d.live[0]?.id }) : null), [text, d, past]), a = got && txAction(got, { wallets: d.wallets, tcats: d.tcats });
  const go = (e: FormEvent) => { e.preventDefault(); if (!a) { notify('Jumlahnya belum terbaca. Contoh: bakso 10rb bca.', { tone: 'error' }); return; } act(a.ops, a.label); setText(''); };
  return <div className="oneline"><form className="say" onSubmit={go}><input value={text} onChange={(e) => setText(e.target.value)} aria-label="Catat transaksi dalam satu kalimat" placeholder="bakso 10rb bca" autoComplete="off" enterKeyHint="done" /><Btn type="submit" look="solid" disabled={!a}>Catat</Btn></form><IconBtn icon="camera" label="Catat dari foto struk" onClick={() => openQuick({ mode: 'ask' })} /><p className="ol-read" aria-live="polite">{a ? <><b>{a.label}</b> {a.detail}</> : text.trim() ? 'Tulis jumlahnya, misalnya 25rb atau 7k+5k.' : 'Tulis untuk apa, berapa, dan dompetnya. Kategori ditebak sendiri.'}</p></div>;
}
export default function Planner() {
  const { path } = usePath(), tab = path.split('/')[2] ?? '', d = useMoney(), [tx, setTx] = useState<Tx | null>(null), { m, safe, plan } = d;
  const empty = !d.live.length;
  return <><div className="sub"><div className="wrap"><Tabs label="Bagian Planner" active={tab ? `/planner/${tab}` : '/planner'} items={[['/planner', 'Ringkas'], ['/planner/transaksi', 'Transaksi'], ['/planner/kewajiban', 'Kewajiban'], ['/planner/rencana', 'Rencana'], ['/planner/atur', 'Atur']]} /></div></div>
  {!tab && <section className="band money-band" aria-label="Keadaan uang sekarang"><div className="wrap"><div className="money-h"><div className="title"><p>Uang bebas</p><h1 className={cx(m.free < 0 && 'minus')}><Num v={m.free} f={rp} /></h1><p>{empty ? 'Buat dompet dulu di bagian Atur, lalu angkanya dihitung sendiri.' : m.free < 0 ? `Kewajiban Anda lebih besar dari uang yang ada. Kurangnya ${rp(-m.free)}.` : `Dari ${rp(m.liquid)} yang bisa dipakai, setelah semua kewajiban disisihkan.`}</p></div>
      {plan.food > 0 && <div className="safe"><p>Aman dipakai hari ini</p><p className="safe-n"><Num v={Math.max(0, safe.left)} f={rp} /></p><p>{safe.left < 0 ? `Sudah lewat ${rp(-safe.left)} dari jatah hari ini.` : `Jatahnya ${rp(safe.perDay)} sehari untuk ${safe.days} hari lagi bulan ini.`}</p></div>}</div>
    {!empty && <><MoneyLine d={d} /><OneLine d={d} /></>}</div></section>}
  <div className="wrap" key={tab}>{tab === 'transaksi' ? <Ledger d={d} edit={setTx} /> : tab === 'kewajiban' ? <Debts d={d} edit={setTx} /> : tab === 'rencana' ? <PlanTable d={d} edit={setTx} /> : tab === 'atur' || empty ? <MoneySetup d={d} /> : <Overview d={d} edit={setTx} />}</div>
  <TxSheet d={d} src={tx} onClose={() => setTx(null)} /></>;
}
