import { EN } from '../../../shared/lang.ts';
import { act, pendingCount, setting } from './store.ts';
export type Lang = 'id' | 'en';
export const lang: Lang = EN ? 'en' : 'id';
const keep = (l: Lang) => { try { localStorage.setItem('lang', l); } catch { /* private window */ } };
/** Every text is picked while the page loads, so a switch reloads. `share` also makes it the choice for devices that have none yet. */
export async function setLang(l: Lang, share = true) {
  if (l === lang) return; keep(l);
  if (share) { act([{ o: 'set', k: 'set', i: 'ui', v: { v: { lang: l } } }]); for (let i = 0; i < 20 && pendingCount(); i++) await new Promise((r) => setTimeout(r, 60)); }
  location.reload();
}
/** A device without its own choice takes the one made elsewhere. */
export function followLang() {
  let own: string | null = 'x'; try { own = localStorage.getItem('lang'); } catch { /* private window */ }
  const l = setting<string>('lang', ''); if (own || (l !== 'id' && l !== 'en') || l === lang) return; keep(l); location.reload();
}
