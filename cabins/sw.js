// Offline support. With signal: always the newest app from the server (and keep a copy).
// Without signal: the last copy. This way an update reaches the phone the next time it opens.
const CACHE = 'cabins-v5';
const SHELL = [
  './', 'index.html', 'css/styles.css', 'js/supabase.js', 'js/util.js', 'js/plan.js', 'js/store.js', 'js/sample.js', 'js/lenders.js', 'js/app.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('cabins') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Network first (skipping the browser's own cache), falling back to the saved copy after 4 seconds or offline.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const net = fetch(req, { cache: 'no-cache' }).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; });
    const slow = new Promise((r) => setTimeout(r, 4000)).then(() => cache.match(req, { ignoreSearch: true }));
    try {
      const res = await Promise.race([net, slow]);
      return res || (await net);
    } catch (err) {
      return (await cache.match(req, { ignoreSearch: true })) || Response.error();
    }
  }));
});
