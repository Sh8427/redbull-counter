/* Red Bull Counter — service worker (offline app shell + runtime cache).
   Bump CACHE when you ship new assets so clients pick them up. */
const CACHE = "rbc-v20";

// Core files worth precaching so the app opens offline after first load.
const CORE = [
  "./",
  "./index.html",
  "./can-3d.js?v=20",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./redbull-can.fbx?v=20",
  "./flavor-can.fbx?v=20",
  "./redbull-label.jpeg?v=20",
  "./redbull-normal.jpeg?v=20",
  "./redbull_open.mp3"
];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then((c) =>
      // best-effort: one missing file must not abort the whole install
      Promise.allSettled(CORE.map((u) => c.add(u)))
    )
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  // App navigations: try network first (fresh HTML), fall back to cached shell.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).catch(() => caches.match("./index.html").then((r) => r || caches.match("./")))
    );
    return;
  }

  // Everything else (scripts, models, fonts, CDN): cache-first, then network+store.
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        // cache successful basic/cors responses for next time
        if (res && (res.status === 200 || res.type === "opaque")) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
