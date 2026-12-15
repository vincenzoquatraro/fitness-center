/* Fitness Center – service worker: l'app si apre anche senza rete.
   Prima prova la rete (così gli aggiornamenti arrivano subito), se manca usa la copia salvata.
   Le chiamate al Google Sheet (POST) non passano di qui. */
const CACHE = 'fc-app-v1';
const CORE = ['./', './index.html', './config.js', './manifest.webmanifest', './assets/logo.png', './assets/icon-192.png', './assets/icon-512.png',
  './assets/ingresso/facciata.webp', './assets/ingresso/loop0.webp', './assets/ingresso/loop1.webp', './assets/ingresso/loop2.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!same && !fonts) return;
  if (same && /gestione\.html$/.test(url.pathname)) return; // la pagina della palestra non va in cache
  if (same && /\/download\/|\.(apk|mp4)$/.test(url.pathname)) return; // APK e video: direttamente dalla rete
  e.respondWith(
    fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});
