const CACHE_NAME = "lumen-shell-v1";

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll([
        new URL("./Lumen.html", self.registration.scope).href,
        new URL("./manifest.webmanifest", self.registration.scope).href
      ]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith("lumen-shell-") &&
                           key !== CACHE_NAME)
            .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" ||
      url.origin !== self.location.origin) return;

  const appUrl = new URL("./Lumen.html", self.registration.scope);

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);

        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());

          if (url.pathname === appUrl.pathname) {
            await cache.put(appUrl.href, response.clone());
          }
        }

        return response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        return await cache.match(request, { ignoreSearch: true }) ||
               await cache.match(appUrl.href) ||
               new Response("Lumen is not cached yet. Connect to the internet and open Lumen once.", {
                 status: 503,
                 headers: { "Content-Type": "text/plain; charset=utf-8" }
               });
      }
    })());
    return;
  }

  if (url.href === appUrl.href ||
      url.href === new URL("./manifest.webmanifest", self.registration.scope).href) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;

      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })());
  }
});