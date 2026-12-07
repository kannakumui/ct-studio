'use strict';
// Each deployment must bump BUILD when any precached asset changes.
const BUILD = '1.2.0';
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
// Explicit update requests only: 1.1 clients activate after all windows close.
self.addEventListener('message', event => {
  if (event.data?.type !== 'CT_ACTIVATE_UPDATE') return;
  event.waitUntil((async () => {
    const reply = data => event.ports[0]?.postMessage({type:'CT_UPDATE_RESULT',...data});
    try {
      const windows = (await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(client => {
        try {const url=new URL(client.url);return url.origin===self.location.origin && url.href.startsWith(root);} catch (_) {return false;}
      });
      if (!event.source || windows.length !== 1 || windows[0].id !== event.source.id) {reply({ok:false,reason:'other-windows'});return;}
      reply({ok:true,version:BUILD});
      await self.skipWaiting();
    } catch (_) {reply({ok:false,reason:'activation-failed'});}
  })());
});
