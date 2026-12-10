const CACHE_NAME = 'europe27-v47';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/paris-hero.jpg',
  '/switzerland-hero.webp',
  '/finland-hero.jpg',
  '/pass-hero.jpg',
  '/budget-hero.jpg',
  '/radar-hero.jpg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/maskable-icon-512x512.png',
];

function fetchWithBypass(request) {
  try {
    const newHeaders = new Headers(request.headers);
    newHeaders.set('Bypass-Tunnel-Reminder', 'true');
    return fetch(new Request(request, { headers: newHeaders }));
  } catch (e) {
    return fetch(request);
  }
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await Promise.allSettled(
          STATIC_ASSETS.map((url) =>
            fetch(new Request(url, { cache: 'reload' }))
              .then((res) => {
                if (res && res.status === 200) {
                  return cache.put(url, res);
                }
              })
              .catch((err) => {
                console.warn('Skip cache asset:', url, err);
              })
          )
        );
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              console.log('Purged old cache:', key);
              return caches.delete(key);
            }
            return Promise.resolve(false);
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never intercept cross-origin requests (OpenStreetMap tiles, Open-Meteo, Google Fonts, etc.)
  if (url.origin !== self.location.origin) {
    return;
  }

  // Never intercept API routes, Vite dev server modules, or HMR endpoints
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/') ||
    url.searchParams.has('t') ||
    url.searchParams.has('v')
  ) {
    return;
  }

  // HTML navigation: Network First (bypassing HTTP disk cache), fallback to cached index.html
  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(req.url, { cache: 'no-store' })
        .catch(() => fetch(req))
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(req, clone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.open(CACHE_NAME).then((cache) =>
            cache.match('/index.html').then((r) => r || cache.match('/'))
          );
        })
    );
    return;
  }

  // Assets: Cache First within active CACHE_NAME, fallback to Network
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetchWithBypass(req)
          .then((networkResponse) => {
            const contentType = networkResponse.headers.get('content-type') || '';
            if (
              networkResponse.status === 200 &&
              !contentType.includes('text/html')
            ) {
              cache.put(req, networkResponse.clone());
            }
            return networkResponse;
          })
          .catch((err) => {
            console.warn('Fetch fallback failed:', req.url, err);
            return new Response('Asset not available offline', { status: 503 });
          });
      })
    )
  );
});

// Dynamic Travel Notification Click Handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data?.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(urlToOpen);
      }
    })
  );
});
