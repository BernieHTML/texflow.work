// Service worker for beatdrop. It does two jobs: keep the page openable
// when the network is not there, and own the notifications, because a
// notification on iOS can only be raised through a registration.
const CACHE = 'beatdrop-v3';
const SHELL = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png',
               './icon-180.png', './icon-maskable-512.png', '/texflowlogo.png'];

// The document, by every path that reaches it.
const DOC = new Set(['/beatdrop', '/beatdrop/', '/beatdrop/index.html']);

self.addEventListener('install', (e) => {
  // Per entry, so one missing file cannot cost the page its offline mode.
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
        keys.filter((k) => k !== CACHE && k.startsWith('beatdrop-')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  const isDoc = e.request.mode === 'navigate' && DOC.has(url.pathname);
  const isAsset = url.pathname === '/texflowlogo.png'
    || /\/beatdrop\/(icon-[\w-]+\.png|manifest\.webmanifest)$/.test(url.pathname);
  if (!isDoc && !isAsset) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = isDoc ? './' : e.request;
    const save = (res) => {
      if (res && res.ok && res.type === 'basic') cache.put(key, res.clone()).catch(() => {});
      return res;
    };

    // The document goes to the network first. Two phones have to be
    // running the same protocol to exchange at all, so handing one of
    // them a version-behind app out of the cache is worse than making
    // it wait: it would fail in a way neither person could read. The
    // race keeps that from costing anything when the network is simply
    // not there.
    if (isDoc){
      const hit = await cache.match(key, { ignoreSearch: true });
      try{
        const res = await Promise.race([
          fetch(e.request).then(save),
          new Promise((_, no) => setTimeout(() => no(new Error('slow')), 2500))
        ]);
        if (res) return res;
      }catch(err){
        if (hit) return hit;
        return fetch(e.request).then(save);
      }
      return hit || fetch(e.request).then(save);
    }

    // Everything else: instant from cache, quietly refreshed for next time.
    const hit = await cache.match(key, { ignoreSearch: true });
    const fresh = fetch(e.request).then(save).catch(() => hit);
    return hit || fresh;
  })());
});

// Tapping one should land you back on the open line, not on a second copy
// of the app.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all){
      if (c.url.includes('/beatdrop') && 'focus' in c) return c.focus();
    }
    if (self.clients.openWindow) return self.clients.openWindow('./');
  })());
});
