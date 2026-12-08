/* Servis çalışanı: uygulama dosyalarını önbelleğe alır, çevrimdışı açılmayı sağlar */
const CACHE = 'kitaplik-v1';
const ASSETS = ['./', 'index.html', 'css/style.css', 'js/util.js', 'js/store.js', 'js/api.js', 'js/book.js', 'js/views.js', 'js/app.js', 'icon.svg', 'manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // API/Sheets isteklerine dokunma
  // Önce ağ, olmazsa önbellek (güncellemeler hemen gelsin)
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html')))
  );
});
