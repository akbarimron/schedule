// One drag for mouse, pen and finger. Fingers hold for a moment first, so scrolling still works.
import { useRef, useState, type PointerEvent as RPointer } from 'react';
import { calm, plainly } from './env.ts';
type Opts = { hold?: number; now?: boolean; start?: () => void; move: (x: number, y: number) => void; end: (done: boolean, x: number, y: number) => void; side?: () => HTMLElement | null; down?: () => HTMLElement | null; hush?: () => boolean };
export function drag(e: RPointer<HTMLElement>, o: Opts) {
  if (e.button || !e.isPrimary) return;
  const el = e.currentTarget, sx = e.clientX, sy = e.clientY, touch = e.pointerType === 'touch', root = document.documentElement; let on = false, x = sx, y = sy, raf = 0, timer = 0;
  const tick = () => { // near an edge the page follows
    if (!on) return; const top = 110, low = innerHeight - 110, dy = o.hush?.() ? 0 : y < top ? (y - top) / 9 : y > low ? (y - low) / 9 : 0; if (dy) scrollBy({ top: dy, behavior: 'instant' });
    const s = o.side?.(); if (s) { const b = s.getBoundingClientRect(), dx = x < b.left + 56 ? (x - b.left - 56) / 7 : x > b.right - 56 ? (x - b.right + 56) / 7 : 0; if (dx) s.scrollLeft += dx; if (dx || dy) o.move(x, y); } else if (dy) o.move(x, y);
    const l = o.down?.(); if (l && l.scrollHeight > l.clientHeight + 2) { const b = l.getBoundingClientRect(), v = y < b.top + 44 ? (y - b.top - 44) / 6 : y > b.bottom - 44 ? (y - b.bottom + 44) / 6 : 0; if (v && y > b.top - 60 && y < b.bottom + 60) { l.scrollTop += v; o.move(x, y); } }
    raf = requestAnimationFrame(tick);
  };
  const begin = () => { on = true; root.dataset.dragging = ''; getSelection()?.removeAllRanges(); o.start?.(); o.move(x, y); raf = requestAnimationFrame(tick); if (touch) navigator.vibrate?.(10); };
  const move = (v: PointerEvent) => { if (v.pointerId !== e.pointerId) return; x = v.clientX; y = v.clientY; if (!on) { const far = Math.hypot(x - sx, y - sy); if (touch && !o.now) { if (far > 9) stop(false); return; } if (far < 4) return; begin(); } o.move(x, y); };
  const up = (v: PointerEvent) => { if (v.pointerId === e.pointerId) stop(true); }, cancel = (v: PointerEvent) => { if (v.pointerId === e.pointerId) stop(false); }, key = (v: KeyboardEvent) => { if (v.key === 'Escape' && on) { v.preventDefault(); v.stopPropagation(); stop(false); } }, still = (v: Event) => { if (on || (touch && o.now)) v.preventDefault(); };
  const stop = (done: boolean) => {
    clearTimeout(timer); cancelAnimationFrame(raf); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); removeEventListener('keydown', key, true); el.removeEventListener('touchmove', still); el.removeEventListener('contextmenu', still);
    if (!on) return; on = false; delete root.dataset.dragging;
    const block = (v: Event) => { v.stopPropagation(); v.preventDefault(); }; addEventListener('click', block, { capture: true, once: true }); setTimeout(() => removeEventListener('click', block, true), 40); // letting go is not a click
    o.end(done, x, y);
  };
  if (touch && !o.now) timer = window.setTimeout(begin, o.hold ?? 280);
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel); addEventListener('keydown', key, true); el.addEventListener('touchmove', still, { passive: false }); el.addEventListener('contextmenu', still);
}
const EASE = 'cubic-bezier(.05,.7,.1,1)';
const pace = (dx: number, dy: number) => Math.round(Math.min(420, Math.max(200, 180 + Math.hypot(dx, dy) * 0.4)));
/** Lifts a copy off the page. It leans with the speed of the hand, then glides to where it was put. */
export function lift(el: HTMLElement, x: number, y: number, o: { box?: DOMRect; wrap?: string } = {}) {
  const box = o.box ?? el.getBoundingClientRect(), ghost = document.createElement('div'), skin = el.cloneNode(true) as HTMLElement, still = calm(), gx = Math.min(x - box.left, box.width), gy = Math.min(y - box.top, box.height); let px = x, py = y, slow = x, lean = 0, raf = 0;
  for (const n of [skin, ...skin.querySelectorAll<HTMLElement>('*')]) { for (const a of ['data-card', 'data-b', 'data-zone', 'id', 'tabindex']) n.removeAttribute(a); n.style.viewTransitionName = 'none'; }
  skin.style.transform = ''; skin.classList.remove('held'); ghost.className = `dragged ${o.wrap ?? ''}`; ghost.ariaHidden = 'true'; ghost.style.width = `${box.width}px`; ghost.append(skin); (el.closest('dialog') ?? document.body).append(ghost);
  const put = () => { ghost.style.transform = `translate(${px - gx}px,${py - gy}px)`; };
  const frame = () => { slow += (px - slow) * 0.16; lean += (Math.max(-6, Math.min(6, (px - slow) * 0.09)) - lean) * 0.22; skin.style.rotate = `${lean.toFixed(2)}deg`; raf = requestAnimationFrame(frame); };
  put(); if (!still) { skin.animate([{ scale: 1, boxShadow: 'none' }, {}], { duration: 200, easing: EASE }); raf = requestAnimationFrame(frame); }
  return {
    el: ghost, to: (a: number, b: number) => { px = a; py = b; put(); },
    /** Fades while something else on the page shows the place. */
    dim: (on: boolean) => { ghost.style.opacity = on ? '0' : ''; },
    /** Glides onto `to`. Without a card there, it shrinks into the zone that took it. Returns how long that takes. */
    land: (to: DOMRect | null, gone = false) => {
      cancelAnimationFrame(raf); if (still || !to) { ghost.remove(); return 0; } const ms = pace(px - gx - to.left, py - gy - to.top), t = { duration: ms, easing: EASE, fill: 'forwards' as const };
      skin.animate([{ rotate: skin.style.rotate || '0deg', scale: getComputedStyle(skin).scale }, { rotate: '0deg', scale: 1, boxShadow: 'none' }], t);
      const end = gone ? { transform: `translate(${to.left + to.width / 2 - box.width / 2}px,${to.top + to.height / 2 - box.height / 2}px) scale(.35)`, opacity: 0 } : { transform: `translate(${to.left}px,${to.top}px)`, width: `${to.width}px`, opacity: 1 };
      const a = ghost.animate([{ transform: ghost.style.transform, width: `${box.width}px`, opacity: getComputedStyle(ghost).opacity }, end], t); a.onfinish = a.oncancel = () => ghost.remove(); setTimeout(() => ghost.remove(), ms + 120); return ms;
    },
  };
}
export type Lift = ReturnType<typeof lift>;
const seen = (r: DOMRect) => r.height > 0 && r.bottom > -80 && r.top < innerHeight + 80;
const places = () => new Map([...document.querySelectorAll<HTMLElement>('[data-card]')].slice(0, 400).map((c) => [c, c.getBoundingClientRect()] as const));
/** Everything that had to move because of a change glides from its old place to the new one. */
export function glide(was: ReturnType<typeof places>, not?: Element | null) {
  if (calm()) return; const old = new Map<string, DOMRect>(); for (const [c, r] of was) if (!old.has(c.dataset.card!)) old.set(c.dataset.card!, r); let n = 0;
  for (const c of document.querySelectorAll<HTMLElement>('[data-card]')) { const a = was.get(c) ?? old.get(c.dataset.card!); if (!a || c === not || n > 90) continue; const b = c.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) + Math.abs(dy) < 1.5 || (!seen(a) && !seen(b)) || !b.height) continue; n++; c.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: pace(dx, dy), easing: EASE }); }
}
/** Marks where something just landed. */
export const landed = (el: Element | null | undefined, wait = 0) => { if (el && !calm()) el.animate([{ backgroundColor: 'var(--ember-soft)', offset: 0 }, { backgroundColor: 'var(--ember-soft)', offset: 0.3 }, {}], { duration: 700, delay: wait, easing: 'ease-out' }); };
/** The top of an element in the page layout, as if no card had stepped aside. */
const flat = (el: HTMLElement) => { const p = el.offsetParent as HTMLElement | null; if (!p) return el.getBoundingClientRect().top; let y = p.getBoundingClientRect().top + p.clientTop + el.offsetTop - (p === document.body ? 0 : p.scrollTop); for (let n = el.parentElement; n && n !== p; n = n.parentElement) y -= n.scrollTop; return y; };

export type Over = { zone: string; before: string | null };
/** Cards ([data-card]) that can be dropped into zones ([data-zone]). In `data-sorted` zones the cards step aside for the one held; `data-grow` marks the list that opens a place at its end, `data-sink` a zone that swallows what it is given. */
export function useCards(drop: (id: string, zone: string, before: string | null) => void, side?: () => HTMLElement | null) {
  const [held, setHeld] = useState<string | null>(null), [over, setOver] = useState<Over | null>(null), last = useRef<Over | null>(null), into = useRef<HTMLElement | null>(null);
  const grab = (e: RPointer<HTMLElement>, id: string, o: { link?: boolean; skin?: HTMLElement | null; wrap?: string; zone?: string } = {}) => {
    if ((e.target as HTMLElement).closest(`input,textarea,.tick,.ib,[popover]${o.link ? '' : ',a[href]'}`)) return;
    const at0 = o.zone ?? '[data-zone]', cards = (z: HTMLElement) => [...z.querySelectorAll<HTMLElement>('[data-card]')].filter((c) => c.parentElement!.closest('[data-zone]') === z), card = e.currentTarget, skin = o.skin ?? card, home = card.closest<HTMLElement>('[data-zone]'), tall = card.offsetHeight; let ghost: Lift | null = null, moved: HTMLElement[] = [], room: HTMLElement | null = null;
    const settle = () => { for (const c of moved) c.style.transform = ''; moved = []; if (room) { room.style.paddingBottom = ''; room = null; } };
    const part = (zone: HTMLElement | null, before: string | null) => { // cards step aside, so the place is visible before letting go
      const was = moved; moved = []; const next = new Map<HTMLElement, number>(), sorted = zone?.dataset.sorted !== undefined, l = sorted ? cards(zone!) : [], mine = l.indexOf(card), rest = l.filter((c) => c !== card);
      const gap = l.length > 1 ? Math.max(0, flat(l[1]) - flat(l[0]) - l[0].offsetHeight) : 8, step = tall + gap, at = before ? rest.findIndex((c) => c.dataset.card === before) : rest.length;
      if (sorted) { let own = 0; rest.forEach((c, i) => { if (mine >= 0) { if (i >= mine && i < at) { next.set(c, -step); own += c.offsetHeight + gap; } else if (i < mine && i >= at) { next.set(c, step); own -= c.offsetHeight + gap; } } else if (i >= at) next.set(c, step); }); if (mine >= 0) next.set(card, own); }
      for (const c of was) if (!next.get(c)) c.style.transform = ''; for (const [c, y] of next) if (y) { c.style.transform = `translateY(${y}px)`; moved.push(c); }
      const g = zone && mine < 0 && zone !== home ? (zone.matches('[data-grow]') ? zone : zone.querySelector<HTMLElement>('[data-grow]')) : null; if (g !== room) { if (room) room.style.paddingBottom = ''; room = g; if (g) g.style.paddingBottom = `${step}px`; }
    };
    drag(e, { side, down: () => into.current ?? card.closest<HTMLElement>('.sheet-b'), start: () => { ghost = lift(skin, e.clientX, e.clientY, { wrap: o.wrap }); setHeld(id); last.current = null; },
      move: (x, y) => {
        ghost?.to(x, y); const zone = document.elementFromPoint(x, y)?.closest<HTMLElement>(at0) ?? null; let n: Over | null = null; into.current = zone?.querySelector<HTMLElement>('[data-scroll]') ?? null;
        if (zone) { let before: string | null = null; if (zone.dataset.sorted !== undefined) for (const c of cards(zone)) { if (c === card) continue; if (y < flat(c) + c.offsetHeight / 2) { before = c.dataset.card!; break; } } n = { zone: zone.dataset.zone!, before }; }
        if (n?.zone !== last.current?.zone || n?.before !== last.current?.before) { last.current = n; part(zone, n?.before ?? null); setOver(n); }
      },
      end: (done) => {
        const to = last.current, was = places(); settle(); into.current = null; last.current = null;
        plainly(() => { setHeld(null); setOver(null); if (done && to) drop(id, to.zone, to.before); });
        const all = [...document.querySelectorAll<HTMLElement>(`[data-card="${CSS.escape(id)}"]`)].filter((c) => c.getClientRects().length), zone = to && done ? document.querySelector<HTMLElement>(`[data-zone="${CSS.escape(to.zone)}"]`) : null, spot = all.find((c) => zone?.contains(c)) ?? (zone?.dataset.sink !== undefined ? null : all[0]) ?? null;
        glide(was, spot); if (spot) { const r = (o.skin && spot.contains(o.skin) ? o.skin : spot).getBoundingClientRect(), ms = ghost?.land(r) ?? 0; if (ms) { spot.animate([{ opacity: 0 }, { opacity: 0 }], ms); if (done && to) landed(spot, ms); } } else if (zone) { const ms = ghost?.land(zone.getBoundingClientRect(), true) ?? 0; landed(zone, ms * 0.6); } else ghost?.land(null);
      } });
  };
  return { held, over, grab };
}
