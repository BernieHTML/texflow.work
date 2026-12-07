// Service worker for the CraterVolt page. It caches this one document and its
// two fonts, and nothing else. The point is the competition hall: whoever scans
// the code second should not pay for the page again, and should still land
// somewhere if the wifi drops mid-pitch.
const CACHE = 'cratervolt-v1';
const SHELL = ['./', './inter-var.woff2', './space-grotesk-var.woff2', '/texflowlogo.png'];

// The document, by every path that can reach it.
const DOC = new Set(['/CraterVolt', '/CraterVolt/', '/CraterVolt/index.html']);

self.addEventListener('install', (e) => {
  // add() is per-entry so one missing file cannot cost the page its offline mode.
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE && k.startsWith('cratervolt-')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  const isDoc = e.request.mode === 'navigate' && DOC.has(url.pathname);
  const isAsset = url.pathname === '/texflowlogo.png' || /\.woff2$/.test(url.pathname);
  if (!isDoc && !isAsset) return;

  // Stale-while-revalidate: instant from cache, quietly refreshed for next time.
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = isDoc ? './' : e.request;
    const hit = await cache.match(key, { ignoreSearch: true });
    const fresh = fetch(e.request).then((res) => {
      if (res && res.ok && res.type === 'basic') cache.put(key, res.clone()).catch(() => {});
      return res;
    });
    return hit || fresh;
  })());
});
