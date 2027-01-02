/* Sprout Valley service worker — network-first with cache fallback.
   Network-first means updates always reach the player; the cache is only a
   fallback for offline. This fixes the stale-build bug where a cache-first
   SW served an old index.html forever. */
const CACHE = "sprout-valley-v6";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE).then(c => Promise.allSettled(ASSETS.map(u => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const cacheable = url.origin === location.origin || url.hostname === "cdnjs.cloudflare.com";

  // Network-first: always try the network so updates land immediately.
  e.respondWith(
    fetch(e.request).then(res => {
      if (res && res.ok && cacheable) {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
      }
      return res;
    }).catch(() => caches.match(e.request))   // offline fallback
  );
});
