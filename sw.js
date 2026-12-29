/* Lexicon Legion service worker — offline app shell.
   Bump CACHE on every release so updated files reach the device. Never touches localStorage. */
const CACHE = 'lexicon-legion-v0.5.0';
const ASSETS = [
  './', './index.html', './dist/style.min.css', './dist/app.min.js', './manifest.json',
  './data/catalog.json', './data/groups/cestus-d.json', './data/groups/common-d.json',
  './data/catalog-id.json', './data/groups/id-1.json', './data/groups/id-2.json', './data/groups/id-3.json', './data/groups/id-4.json',
  './icons/logo.svg', './icons/favicon-32.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
  './assess/', './assess/index.html', './assess/style.css', './assess/app.js', './assess/words.js',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  // CacheStorage is shared by every app on the letulip.github.io origin: delete only our own old caches (by prefix).
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('lexicon-legion-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok && new URL(e.request.url).origin === location.origin) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  })));
});
