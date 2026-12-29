const CACHE = 'louie-ai-hq-pwa-v1';
const PRECACHE = ['/ai-hq-icon-192.png', '/ai-hq-icon-512.png', '/manifest.webmanifest'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(PRECACHE)).catch(() => {}).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never cache private APIs or auth routes
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return;
  // Immutable versioned 3D engine & Blender GLB model + icons: cache-first
  const cacheable =
    url.pathname === '/ai-hq-icon-192.png' ||
    url.pathname === '/ai-hq-icon-512.png' ||
    url.pathname === '/manifest.webmanifest' ||
    ((url.pathname === '/ai-hq-3d.js' || url.pathname === '/ai-hq-assets/hq-office.glb') && url.searchParams.has('v'));
  if (!cacheable) return;

  event.respondWith(
    caches.open(CACHE).then(async cache => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const fresh = await fetch(req);
      if (fresh && fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
      return fresh;
    })
  );
});
