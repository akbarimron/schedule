import { useState, type FormEvent } from 'react';
import { api } from '../lib/api.ts';
import { cx, site } from '../lib/env.ts';
import { lang, setLang } from '../lib/language.ts';
import { Btn, Field, Input } from '../lib/ui.tsx';
export function Login() {
  const [v, setV] = useState({ user: '', pass: '', code: '' }), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [show, setShow] = useState(false);
  const full = [v.user.trim() !== '', v.pass !== '', /^\d{6}$/.test(v.code.replace(/\s/g, ''))];
  const go = async (e: FormEvent) => { e.preventDefault(); if (full.includes(false)) { setErr('Isi nama, kata sandi, dan enam angka dari aplikasi autentikator.'); return; } setBusy(true); setErr(''); try { await api('login', v); location.replace(location.pathname === '/masuk' ? '/' : location.href); } catch (x) { setErr((x as Error).message); setBusy(false); setV((o) => ({ ...o, code: '' })); } };
  return <main className="login" data-ground={site === 'todolist' ? 'ink' : 'ember'}><div className="login-a"><h1>{site === 'todolist' ? 'Todolist' : 'Schedule'}</h1><p>{site === 'todolist' ? 'Tugas, papan, dan kalender Anda dalam satu tempat.' : 'Jam, uang, dan minggu kuliah Anda dalam satu tempat.'}</p>
    <div className="login-line" aria-hidden="true">{full.map((f, i) => <i key={i} className={cx(f && 'on', busy && 'busy')} />)}</div></div>
    <form onSubmit={go} noValidate><h2>Masuk</h2><p className="muted">Pakai nama dan kata sandi yang dibuat lewat npm run setup.</p>
      <Field label="Nama"><Input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={v.user} onChange={(e) => setV({ ...v, user: e.target.value })} autoFocus /></Field>
      <Field label="Kata sandi"><span className="pass"><Input name="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={v.pass} onChange={(e) => setV({ ...v, pass: e.target.value })} /><Btn look="quiet" small onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Tutup' : 'Lihat'}</Btn></span></Field>
      <Field label="Kode autentikator" hint="Enam angka, berganti tiap 30 detik"><Input name="code" className="nums" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={v.code} onChange={(e) => setV({ ...v, code: e.target.value })} /></Field>
      {err && <p className="login-e" role="alert">{err}</p>}<Btn type="submit" look="solid" disabled={busy}>{busy ? 'Memeriksa' : 'Masuk'}</Btn>
      <p className="login-l"><button type="button" lang={lang === 'id' ? 'en' : 'id'} onClick={() => void setLang(lang === 'id' ? 'en' : 'id', false)}>{lang === 'id' ? 'Read in English' : 'Baca dalam bahasa Indonesia'}</button></p></form></main>;
}
