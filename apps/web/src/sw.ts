// Vigila2 service worker (PWA). TypeScript source; plugins/service-worker.ts serves it and emits it as /sw.js.
// Production: the app and the drawings are stored on the device (works with poor signal on site).
// Development (?mode=dev): network only, so Vite reloading is not broken.
export {};
declare const self: ServiceWorkerGlobalScope;

const DEV = new URL(self.location.href).searchParams.get("mode") === "dev";
const CACHE = "vigila2-v2";
const CACHEABLE = /^\/(assets|icons|drawings)\//;

self.addEventListener("install", (e) => {
  void self.skipWaiting();
  if (!DEV) e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/manifest.webmanifest", "/icons/icon-192.png"])));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (DEV || req.method !== "GET" || url.origin !== self.location.origin) {
    e.respondWith(fetch(req));
    return;
  }
  // pages: network first; without signal, the last stored one
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((r) => {
          // only the app is stored: an error page must not replace it
          if (r.ok && url.pathname === "/" && (r.headers.get("content-type") ?? "").includes("text/html")) {
            const copy = r.clone();
            void caches.open(CACHE).then((c) => c.put("/", copy));
          }
          return r;
        })
        .catch(async () => (await caches.match("/")) ?? Response.error()),
    );
    return;
  }
  // static files: stored copy first, refreshed in the background
  if (CACHEABLE.test(url.pathname)) {
    e.respondWith(
      caches.open(CACHE).then(async (c) => {
        const cached = await c.match(req);
        const network = fetch(req)
          .then((r) => {
            if (r.ok) void c.put(req, r.clone());
            return r;
          })
          .catch(() => cached ?? Response.error());
        return cached ?? network;
      }),
    );
  }
});
