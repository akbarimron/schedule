// Finds every text in web/src and, while building, puts the English one from web/lang/en.ts next to it.
// `node scripts/lang.ts` lists texts that have no translation yet. The same check runs in the tests.
import fs from 'node:fs';
import path from 'node:path';
import { parseAst, type Plugin } from 'vite';

export type Dict = { all: Record<string, string>; files: Record<string, Record<string, string>>; same: string[] };
type Node = { type: string; start: number; end: number; [k: string]: any };
type Text = { kind: 'jsx' | 'attr' | 'str' | 'tpl'; s: number; e: number; key: string; lead: string; trail: string; parts: [number, number][]; before?: [number, number]; ctx: string };
const root = path.resolve(import.meta.dirname, '..'), src = path.join(root, 'web/src');
// Attributes and type positions never hold readable text.
const PLAIN = /^(className|look|icon|id|type|name|role|href|key|data-.*|aria-(live|haspopup|current|controls|labelledby|describedby|pressed|sort|autocomplete)|inputMode|autoComplete|enterKeyHint|autoCapitalize|d|viewBox|fill|stroke.*|method|target|rel|value|tone|kind|as|accept|side|align|tag|dir|style|transform|to|x|y|textAnchor|preserveAspectRatio|spellCheck|htmlFor|step|size|mode|pattern)$/;
const TYPES = /^(Import|TS(TypeAnn|TypeAlias|Interface|TypeParam|TypeLit|Union|LiteralType|TypeRef|ArrayType))/, WORD = /\p{L}{2}/u;
/** JSX drops line breaks with their indent and keeps other spaces. */
const jsxText = (raw: string) => { const l = raw.split(/\r?\n/); return l.map((x, i) => (i ? x.trimStart() : x)).map((x, i) => (i < l.length - 1 ? x.trimEnd() : x)).filter(Boolean).join(' '); };

export function scan(code: string, file: string): Text[] {
  const out: Text[] = [];
  const walk = (n: any, up: Node[], key: string, sib?: Node[]): void => {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach((x) => walk(x, up, key, key === 'children' ? n : undefined)); return; }
    if (!n.type || TYPES.test(n.type) || n.type === 'ExportAllDeclaration') return;
    const p = up.at(-1), attr = [...up].reverse().find((x) => x.type === 'JSXAttribute')?.name.name, plain = attr !== undefined && PLAIN.test(String(attr));
    const ctx = !p ? '' : p.type === 'Property' ? `.${p.key.name ?? p.key.value}` : p.type === 'CallExpression' ? `${p.callee.name ?? p.callee.property?.name}()` : p.type;
    if (n.type === 'JSXText') {
      const v = jsxText(n.raw ?? n.value), k = v.trim(), b = sib?.[sib.indexOf(n) - 1];
      if (WORD.test(k)) out.push({ kind: 'jsx', s: n.start, e: n.end, key: k, lead: /^\s*/.exec(v)![0], trail: /\s*$/.exec(v)![0], parts: [], before: b?.type === 'JSXExpressionContainer' ? [b.expression.start, b.expression.end] : undefined, ctx: 'jsx' });
      return;
    }
    if (n.type === 'Literal' && typeof n.value === 'string') {
      const skip = plain || (key === 'key' && p!.type === 'Property' && !p!.computed) || ['BinaryExpression', 'SwitchCase', 'MemberExpression'].includes(p!.type);
      if (!skip && WORD.test(n.value)) out.push({ kind: p!.type === 'JSXAttribute' ? 'attr' : 'str', s: n.start, e: n.end, key: n.value, lead: '', trail: '', parts: [], ctx });
      return;
    }
    if (n.type === 'TemplateLiteral' && !plain && p?.type !== 'TaggedTemplateExpression' && n.quasis.some((q: Node) => WORD.test(q.value.raw)))
      out.push({ kind: 'tpl', s: n.start, e: n.end, key: n.quasis.map((q: Node, i: number) => q.value.cooked + (q.tail || i === n.quasis.length - 1 ? '' : `{${i}}`)).join(''), lead: '', trail: '', parts: n.expressions.map((x: Node) => [x.start, x.end]), ctx });
    for (const k of Object.keys(n)) if (k !== 'type' && typeof n[k] === 'object') walk(n[k], [...up, n], k);
  };
  walk(parseAst(code, { lang: file.endsWith('x') ? 'tsx' : 'ts' }, file), [], '');
  return out.sort((a, b) => a.s - b.s || b.e - a.e);
}
/** A bare lowercase word is often a stored value, so it is only translated when its file asks for it. */
const loose = (t: Text) => t.kind !== 'str' || /\s/.test(t.key) || /^\p{Lu}/u.test(t.key);
export const lookUp = (d: Dict, file: string, t: Text) => d.files[file]?.[t.key] ?? (loose(t) ? d.all[t.key] : undefined);
/** Style values, addresses and other code that only looks like text. */
const CODE = /^[/#.[(&-]|^\w+[-?]\S*\{|^dragged |^input,|cubic-bezier|circle\(|translate|scale\(|calc\(|var\(|::|rotate\(|px\b|deg$|rem$|^https?:|\/|\w\(|^[\w-]+\.(csv|ics)$|^\S*\{\d\}\S*\.(csv|ics)$|^(\{\d\})?-?\{?\d?\}?$/;
const readable = (t: Text) => { const bare = t.key.replace(/\{\d+\}/g, '').trim(); return t.kind === 'jsx' || ((/\s/.test(bare) || /^\p{Lu}/u.test(bare) || t.kind === 'tpl') && !CODE.test(t.key)); };

export function translate(code: string, file: string, d: Dict): string | null {
  const all = scan(code, file); let hit = false;
  const range = (a: number, b: number): string => { let out = '', at = a; for (const t of all) { if (t.s < at || t.e > b) continue; const v = lookUp(d, file, t); if (v === undefined) continue; hit = true; out += code.slice(at, t.s) + pair(t, v); at = t.e; } return out + code.slice(at, b); };
  const pair = (t: Text, v: string) => {
    const text = v === '' ? '' : t.lead + v + t.trail, quote = (x: string) => JSON.stringify(x), live = /\{(\d+|<)(?::[^{}]*)?\}/.test(v);
    const arg = (i: string) => { const r = i === '<' ? t.before : t.parts[+i]; if (!r) throw new Error(`${file}: "${t.key}" has no part {${i}}`); return range(...r); };
    const eng = !live ? quote(text) : `\`${text.replace(/[\\`]|\$(?=\{)/g, '\\$&').replace(/\{(\d+|<)(?::([^{}|]*)\|([^{}]*))?\}/g, (_m, i: string, one?: string, many?: string) => (one === undefined ? `\${${arg(i)}}` : `\${__pl(${arg(i)}, ${quote(one)}, ${quote(many!)})}`))}\``;
    const old = t.kind === 'jsx' ? quote(t.lead + t.key + t.trail) : t.kind === 'tpl' ? inner(t) : code.slice(t.s, t.e), both = `(__en ? ${eng} : ${old})`;
    return t.kind === 'jsx' || t.kind === 'attr' ? `{${both}}` : both;
  };
  const inner = (t: Text) => { let out = '', at = t.s; for (const [a, b] of t.parts) { out += code.slice(at, a) + range(a, b); at = b; } return out + code.slice(at, t.e); };
  const done = range(0, code.length); if (!hit) return null;
  return `import { EN as __en, pl as __pl } from ${JSON.stringify(path.join(root, 'shared/lang.ts'))};\n${done}`;
}
export function lang(d: Dict): Plugin {
  return { name: 'schedule-lang', enforce: 'pre', transform(code, id) { const f = id.split('?')[0]; if (!f.startsWith(src + path.sep) || !/\.tsx?$/.test(f)) return null; const out = translate(code, path.relative(src, f).split(path.sep).join('/'), d); return out === null ? null : { code: out, map: null }; } };
}
export function missing(d: Dict) {
  const none: string[] = [], used = new Set<string>(), same = new Set(d.same);
  for (const f of (fs.readdirSync(src, { recursive: true }) as string[]).map((x) => x.split(path.sep).join('/')).filter((x) => /\.tsx?$/.test(x) && x !== 'lib/icons.tsx'))
    for (const t of scan(fs.readFileSync(path.join(src, f), 'utf8'), f)) { if (d.files[f]?.[t.key] !== undefined) used.add(`${f}|${t.key}`); else if (loose(t) && d.all[t.key] !== undefined) used.add(t.key); else if (readable(t) && !same.has(t.key)) none.push(`${f}: ${t.key}`); }
  const spare = [...Object.keys(d.all).filter((k) => !used.has(k)), ...Object.entries(d.files).flatMap(([f, m]) => Object.keys(m).map((k) => `${f}|${k}`)).filter((k) => !used.has(k))];
  return { none, spare };
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) { const d = (await import('../web/lang/en.ts')).default, m = missing(d); for (const x of m.none) console.log('no English:', x); for (const x of m.spare) console.log('not used:', x); if (!m.none.length) console.log('every text has an English version'); process.exitCode = m.none.length ? 1 : 0; }
