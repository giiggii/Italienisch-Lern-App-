// Service Worker: macht die App offline nutzbar. Zuerst wird das Netz versucht, damit Aktualisierungen sofort ankommen.
const CACHE = 'parliamo-v6';
const SHELL = ['./', 'index.html', 'app/css/style.css', 'app/js/app.js', 'app/js/data.js', 'app/js/store.js', 'app/js/ai.js', 'app/js/tts.js', 'app/js/exercises.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-180.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
