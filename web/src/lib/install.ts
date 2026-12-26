import { useSyncExternalStore } from 'react';
import { go } from './router.tsx';

/** What the browser hands over when this site can be installed as an app. */
type Ask = Event & { prompt: () => Promise<{ outcome: string }> };
let ask: Ask | null = null, done = false; const subs = new Set<() => void>(), ping = () => subs.forEach((f) => f()), opened = Date.now();
const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** Keeps the app on this device, so it opens at once and can be installed. */
export function startApp() {
  addEventListener('beforeinstallprompt', (e) => { ask = e as Ask; ping(); }); addEventListener('appinstalled', () => { ask = null; done = true; ping(); });
  // a shortcut on the icon goes to its page in the window that is already open
  (window as { launchQueue?: { setConsumer: (f: (p: { targetURL?: string }) => void) => void } }).launchQueue?.setConsumer((p) => { const u = p.targetURL ? new URL(p.targetURL) : null; if (u && u.origin === location.origin && u.pathname !== '/' && u.pathname !== location.pathname) go(u.pathname + u.search); });
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return; const sw = navigator.serviceWorker, had = !!sw.controller;
  // a newer build took over: switch right after opening, never while someone is already busy
  sw.addEventListener('controllerchange', () => { const el = document.activeElement as HTMLElement | null; if (had && Date.now() - opened < 6000 && !document.querySelector('dialog[open]') && !(el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable))) location.reload(); });
  const add = () => void sw.register('/sw.js').then((r) => { let last = Date.now(); addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 1_800_000) { last = Date.now(); void r.update().catch(() => undefined); } }); }, () => undefined);
  if (document.readyState === 'complete') add(); else addEventListener('load', add);
}
const state = () => (done || standalone() ? 'installed' : ask ? 'ready' : 'manual');
/** 'ready': one press installs it. 'manual': the browser only offers it in its own menu. */
export const useInstall = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, state);
export const install = async () => { const a = ask; if (!a) return; const { outcome } = await a.prompt(); if (outcome === 'accepted') { ask = null; ping(); } };
