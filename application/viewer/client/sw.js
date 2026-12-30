/* global self, caches, fetch, URL, __SHELL__ */
// Keeps the app shell usable offline. Only files of the build are ever stored: API, sign-in and every other
// request go straight to the network, so no account data can end up in a cache.
// __BUILD__ and __SHELL__ are filled in by the build (vite.config.ts), so every release is a new worker.
const CACHE = 'metrion-__BUILD__';
const SHELL = __SHELL__;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

// Sent by the "Reload" button of the update notice.
self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') void self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/^\/(api|auth|docs|openapi|healthz|readyz)/.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    // Always the server's page when it answers; the stored shell only when there is no network.
    event.respondWith(fetch(request).catch(() => caches.match('/', { cacheName: CACHE })));
    return;
  }
  if (SHELL.includes(url.pathname)) {
    event.respondWith(
      caches.match(url.pathname, { cacheName: CACHE }).then((hit) => hit ?? fetch(request)),
    );
  }
});
