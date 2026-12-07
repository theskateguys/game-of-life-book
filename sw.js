/* Offline support: the book works without internet after the first visit. */
const CACHE = 'books-v4';
const CORE = [
  '/', '/game-of-life/', '/quiet-faith/', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png',
  '/quiet-faith/qf-morning.jpg', '/quiet-faith/qf-morning-800.jpg',
  '/quiet-faith/qf-evening.jpg', '/quiet-faith/qf-evening-800.jpg',
  '/angels-demons/reader.css', '/angels-demons/reader.js', '/angels-demons/pages.js', '/angels-demons/cover.jpg'
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((k) => /^books-v\d+$/.test(k) && k !== CACHE).map((k) => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin && /^\/angels-demons\/pages\/\d{4}\.jpg$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
    return;
  }
  if (req.mode === 'navigate') {
    // network first so new versions show up; fall back to the saved copy offline
    e.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; }).catch(() => caches.match(req).then((hit) => hit || caches.match('/'))));
    return;
  }
  if (url.origin === location.origin || url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com')) {
    e.respondWith(caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
