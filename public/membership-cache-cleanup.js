// Remove sensitive responses left by older PWA versions; preserve application assets and other data.
self.addEventListener("activate", event => {
  const sensitive = /^https?:\/\/[^/]+\/(?:api\/(?:admin|suscripcion)(?:\/|\?|$)|rest\/v1\/perfiles(?:\/|\?|$))/;
  event.waitUntil(caches.keys().then(names => Promise.all(names.map(async name => {
    const cache = await caches.open(name);
    const requests = await cache.keys();
    await Promise.all(requests.filter(request => sensitive.test(request.url)).map(request => cache.delete(request)));
  }))));
});
