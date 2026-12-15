

const CACHE = "sinergia-nutricional-v5.1";

const ARCHIVOS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon.svg",
  "./porciones.js",
  "./hidratacion.js"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ARCHIVOS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key =>
          key.startsWith("sinergia-nutricional-") &&
          key !== CACHE
        ).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);

  if (event.request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response.ok) {
          const copia = response.clone();
          caches.open(CACHE).then(cache =>
            cache.put(event.request, copia)
          );
        }
        return response;
      })
      .catch(async () => {
        const guardado = await caches.match(event.request);
        if (guardado) return guardado;

        if (event.request.mode === "navigate") {
          const inicio = await caches.match("./index.html");
          if (inicio) return inicio;
        }

        return new Response("Sin conexión", {
          status: 503
        });
      })
  );
});
