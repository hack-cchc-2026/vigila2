// Service worker de Vigila2 (PWA). Fuente en TypeScript; plugins/service-worker.ts lo sirve y lo emite como /sw.js.
// Producción: la app, los planos y los modelos YOLO quedan guardados en el equipo (sirve con mala señal en obra).
// Desarrollo (?mode=dev): solo deja pasar a la red, para no romper la recarga de Vite ni la red de cámaras.
export {};
declare const self: ServiceWorkerGlobalScope;

const DEV = new URL(self.location.href).searchParams.get("mode") === "dev";
const CACHE = "vigila2-v1";
const GUARDAR = /^\/(assets|models|ort|icons|drawings)\//;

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
  // páginas: red primero, si no hay señal la última guardada
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((r) => {
          // solo se guarda la app: una página de error no debe reemplazarla
          if (r.ok && (r.headers.get("content-type") ?? "").includes("text/html")) {
            const copia = r.clone();
            void caches.open(CACHE).then((c) => c.put("/", copia));
          }
          return r;
        })
        .catch(async () => (await caches.match("/")) ?? Response.error()),
    );
    return;
  }
  // archivos estáticos y modelos: lo guardado primero, y se actualiza por detrás
  if (GUARDAR.test(url.pathname)) {
    e.respondWith(
      caches.open(CACHE).then(async (c) => {
        const guardado = await c.match(req);
        const red = fetch(req)
          .then((r) => {
            if (r.ok) void c.put(req, r.clone());
            return r;
          })
          .catch(() => guardado ?? Response.error());
        return guardado ?? red;
      }),
    );
  }
});
