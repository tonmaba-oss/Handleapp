// Handleliste – service worker
// Øk VERSION ved hver ny utgave. Da henter telefonen den nye versjonen og viser «Ny versjon er klar».
const VERSION = '0.7.0';
const APP_CACHE = 'handleliste-app-' + VERSION;
const RUNTIME_CACHE = 'handleliste-runtime'; // tekstgjenkjenning, lagres etter første bruk
const APP_FILES = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP_CACHE).then(c => c.addAll(APP_FILES)));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('handleliste-app-') && k !== APP_CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Selve appen: virker uten nett, oppdateres i bakgrunnen
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(APP_CACHE);
      const hit = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' && await cache.match('./index.html'));
      if (hit) return hit;
      try { return await fetch(req); } catch (err) { return new Response('Ingen nettilkobling', { status: 503 }); }
    })());
    return;
  }

  // Tekstgjenkjenning (Tesseract og norsk språkfil): lagres første gang, virker uten nett etterpå
  if (/cdn\.jsdelivr\.net|tessdata|unpkg\.com/.test(url.host + url.pathname)) {
    e.respondWith((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
      return res;
    })());
  }
});
