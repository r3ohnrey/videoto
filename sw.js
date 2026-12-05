importScripts('./version.js');

const CDN_HOSTS = [
  'unpkg.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'raw.githubusercontent.com'
];

/* Helper: fetch bypassing browser HTTP cache and store into the target cache */
async function cacheFresh(cache, url) {
  const req = new Request(url, { cache: 'reload' });
  const res = await fetch(req);
  if (res && res.status === 200) {
    await cache.put(url, res.clone());
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(self.VIDEOTO_CACHE).then(async (cache) => {
      await Promise.all(self.VIDEOTO_CORE_FILES.map((u) => cacheFresh(cache, u)));
      await Promise.allSettled(self.VIDEOTO_ASSET_FILES.map((u) => cacheFresh(cache, u)));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([
    self.VIDEOTO_CACHE,
    self.VIDEOTO_CDN_CACHE,
    self.VIDEOTO_MEDIA_CACHE
  ]);
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(async () => {
        const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const client of list) {
          client.postMessage({ type: 'VIDEOTO_UPDATED', version: self.VIDEOTO_VERSION });
        }
      })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.includes('app.html') && 'focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./app.html');
    })
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  /* 0. NEVER serve version.js from cache when online — always bypass */
  if (url.origin === self.location.origin && url.pathname.endsWith('/version.js')) {
    event.respondWith(
      fetch(new Request(req.url, { cache: 'no-store' }))
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(self.VIDEOTO_CACHE).then((c) => c.put('./version.js', copy));
          }
          return res;
        })
        .catch(() => caches.match('./version.js'))
    );
    return;
  }

  /* 1. Local MP3 files: Cache-first (only full 200 responses, never 206 partial chunks) */
  if (url.origin === self.location.origin && url.pathname.includes('/mp3/')) {
    event.respondWith(
      caches.open(self.VIDEOTO_MEDIA_CACHE).then(async (cache) => {
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        const res = await fetch(req);
        if (res && res.status === 200) cache.put(req, res.clone());
        return res;
      })
    );
    return;
  }

  /* 2. Same-origin app shell & assets: Network-first bypassing HTTP cache, fallback to SW cache */
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(new Request(req, { cache: 'no-cache' }))
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(self.VIDEOTO_CACHE).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(async () => {
          const hit = (await caches.match(req, { ignoreSearch: true })) || (await caches.match(url.pathname));
          if (hit) return hit;
          if (req.mode === 'navigate') {
            return (await caches.match('./app.html')) || caches.match('./index.html');
          }
          return new Response('Offline', { status: 503 });
        })
    );
    return;
  }

  /* 3. FFmpeg.wasm & Fonts on external CDNs: Cache-first */
  if (CDN_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.open(self.VIDEOTO_CDN_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res && (res.status === 200 || res.type === 'opaque')) {
          cache.put(req, res.clone());
        }
        return res;
      })
    );
  }
});
