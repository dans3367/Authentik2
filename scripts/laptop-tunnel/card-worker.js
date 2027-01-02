// The tunnel build supplies cacheName and the exact set of hashed card assets.
// All /rewards/<uuid> pages use the same public shell. Never cache API responses.
const shell = "/rewards/00000000-0000-0000-0000-000000000000";

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([shell, ...assets]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith("loyalty-release-") && key !== cacheName);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate" && /^\/rewards\/[a-f0-9-]{36}\/?$/.test(url.pathname)) {
    event.respondWith(fetch(request).catch(() => caches.match(shell, { cacheName })));
  } else if (assets.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname, { cacheName }).then(hit => hit || fetch(request)));
  }
});
