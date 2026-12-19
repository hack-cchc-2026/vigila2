// Service worker de Vigila2 (PWA).
// Producción: la app, los planos y los modelos YOLO quedan guardados en el equipo (sirve con mala señal en obra).
// Desarrollo (?modo=dev): solo deja pasar a la red, para no romper la recarga de Vite ni la red de cámaras.
const DEV = new URL(self.location.href).searchParams.get("modo") === "dev";
const CACHE = "vigila2-v1";
const GUARDAR = /^\/(assets|modelos|ort|iconos|planos)\//;

self.addEventListener("install", (e) => {
  self.skipWaiting();
  if (!DEV) e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/manifest.webmanifest", "/iconos/icono-192.png"])));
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
            caches.open(CACHE).then((c) => c.put("/", copia));
          }
          return r;
        })
        .catch(() => caches.match("/")),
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
            if (r.ok) c.put(req, r.clone());
            return r;
          })
          .catch(() => guardado);
        return guardado ?? red;
      }),
    );
  }
});
