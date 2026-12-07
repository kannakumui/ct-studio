'use strict';
// Each deployment must bump BUILD when any precached asset changes.
const BUILD = '1.1.0';
const PREFIX = 'ct-studio-pwa:' + self.registration.scope + ':';
const CACHE = PREFIX + BUILD;
const root = self.registration.scope;
const index = new URL('index.html', root).href;
const assets = ['index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'].map(p => new URL(p, root).href);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(assets.map(url => new Request(url, {cache:'reload'})));
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!url.href.startsWith(root) || url.origin !== self.location.origin) return;
  const canonical = url.origin + url.pathname;
  const isAppNavigation = request.mode === 'navigate' && (canonical === root || canonical === index);
  if (!isAppNavigation && !assets.includes(canonical)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(isAppNavigation ? index : canonical);
    return hit || fetch(request);
  })());
});
