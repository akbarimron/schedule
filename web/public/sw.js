// Keeps the app shell on the device so it opens instantly and works offline. Data lives in IndexedDB, not here.
const BUILD = '__BUILD__', FILES = ['__FILES__'], CACHE = 'shell-' + BUILD;
const OURS = /^\/(habit|planner|college|todolist|setelan|masuk|t|mendatang|papan|daftar|kalender|proyek)?(\/|$)/;
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', ...FILES])).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('shell-')) await caches.delete(k); await self.clients.claim(); })()); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/_assets/') && !u.pathname.includes('/vendor/')) { e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((n) => { if (n.ok) { const k = n.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)); } return n; }))); return; }
  // pages: the stored shell of this build answers at once. A newer build arrives as a new worker, which stores its own shell first.
  if (e.request.mode === 'navigate' && OURS.test(u.pathname) && !u.pathname.startsWith('/_api')) e.respondWith(caches.open(CACHE).then((c) => c.match('/')).then((r) => r || fetch(e.request)));
});
