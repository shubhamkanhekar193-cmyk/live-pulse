const CACHE = 'live-pulse-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first, so users always get the newest version. The cache is only a fallback when offline.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const sameSite = new URL(req.url).origin === self.location.origin;
  if (req.method !== 'GET' || !sameSite || req.headers.has('range')) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./')))
  );
});
