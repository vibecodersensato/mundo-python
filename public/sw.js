const CACHE_VERSION = '1.10.0';
const CACHE_PREFIX = 'mundo-python-cache-';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;

const CORE_PRECACHE_PATHS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/favicon.png',
  './assets/logo.png',
  './assets/images/titulo-mundo-python.png',
  './assets/images/mapa/mapa-mundo.webp'
];

function resolveScopedUrl(relativePath) {
  const base = self.registration?.scope || self.location.href;
  return new URL(relativePath, base).toString();
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          CORE_PRECACHE_PATHS.map((relPath) => cache.add(resolveScopedUrl(relPath)))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!request || request.method !== 'GET') {
    return;
  }

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const cached =
            (await cache.match(request)) ||
            (await cache.match(resolveScopedUrl('./index.html'))) ||
            (await cache.match(resolveScopedUrl('./')));
          return cached || Response.error();
        })
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) {
        return cached;
      }
      const response = await fetch(request);
      if (response && response.ok && response.type === 'basic') {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
  );
});
