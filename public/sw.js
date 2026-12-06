const CACHE_NAME = "fluixx-static-v1";
const STATIC_ASSETS = ["/manifest.json", "/fluixx-icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Never cache authenticated pages, API calls, user media, or cross-origin data.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname === "/manifest.json" || url.pathname === "/fluixx-icon.svg") {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
  }
});
