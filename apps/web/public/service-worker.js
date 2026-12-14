const cacheName = 'pebble-crew-public-v3';
// Built code and styles. Their names change with their content, so a stored copy is
// always correct; iOS keeps this store when it drops the browser cache of a closed app.
const assetCache = 'pebble-crew-assets';
const assetLimit = 300;
const publicPaths = [
  '/offline.html',
  '/offline.css',
  '/icons/pebble-180.png',
  '/icons/pebble-192.png',
  '/icons/pebble-512.png',
];

globalThis.addEventListener('install', (event) => {
  event.waitUntil(
    globalThis.caches
      .open(cacheName)
      .then((cache) => cache.addAll(publicPaths))
      .then(() => globalThis.skipWaiting()),
  );
});
globalThis.addEventListener('activate', (event) => {
  event.waitUntil(
    globalThis.caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('pebble-crew-public-') && key !== cacheName)
            .map((key) => globalThis.caches.delete(key)),
        ),
      )
      .then(() => globalThis.clients.claim()),
  );
});
globalThis.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== globalThis.location.origin || url.search) return;
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cachedAsset(request, event));
  } else if (publicPaths.includes(url.pathname)) {
    event.respondWith(
      globalThis.caches.match(request).then((cached) => cached ?? globalThis.fetch(request)),
    );
  } else if (request.mode === 'navigate' && ['/', '/index.html'].includes(url.pathname)) {
    // Owner pages, API responses, chats, files and credentials are never cached. The page
    // itself always comes from the server, so it never runs with another release's code.
    event.respondWith(
      globalThis.fetch(request).catch(() => globalThis.caches.match('/offline.html')),
    );
  }
});

function cachedAsset(request, event) {
  return globalThis.caches.open(assetCache).then((cache) =>
    cache.match(request).then((cached) => {
      if (cached) return cached;
      return globalThis.fetch(request).then((response) => {
        if (response.ok && response.type === 'basic')
          event.waitUntil(
            cache
              .put(request, response.clone())
              .then(() => cache.keys())
              // Oldest first: drop earlier releases' files once the store is full.
              .then((keys) =>
                Promise.all(keys.slice(0, -assetLimit).map((key) => cache.delete(key))),
              )
              .catch(() => undefined),
          );
        return response;
      });
    }),
  );
}

// Message alerts. The server sends only while no Pebble Crew window is in view.
// They are declarative (web_push 8030): when this worker cannot run, Safari shows the
// proposed notification and sets the badge itself. When it runs, it shows the same alert.
function proposedAlert(event) {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = {};
  }
  const proposed = message?.web_push === 8030 ? message.notification : undefined;
  return proposed && typeof proposed === 'object' ? proposed : {};
}
globalThis.addEventListener('push', (event) => {
  const alert = proposedAlert(event);
  const title = typeof alert.title === 'string' && alert.title ? alert.title : 'Pebble Crew';
  const body = typeof alert.body === 'string' ? alert.body : 'New message';
  const profile = typeof alert.data?.profile === 'string' ? alert.data.profile : '';
  const badge = Number.parseInt(alert.app_badge, 10);
  const badging =
    Number.isSafeInteger(badge) && badge > 0 && 'setAppBadge' in globalThis.navigator
      ? globalThis.navigator.setAppBadge(badge).catch(() => undefined)
      : Promise.resolve();
  event.waitUntil(
    Promise.all([
      badging,
      globalThis.registration.showNotification(title.slice(0, 80), {
        body: body.slice(0, 240),
        tag: typeof alert.tag === 'string' ? alert.tag : 'pebble',
        icon: '/icons/pebble-192.png',
        badge: '/icons/pebble-192.png',
        data: { profile },
      }),
    ]),
  );
});
globalThis.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const profile = event.notification.data?.profile;
  const target = /^[A-Za-z0-9_-]{1,64}$/.test(profile ?? '')
    ? `/#chat=${encodeURIComponent(profile)}`
    : '/';
  // A suspended iPhone app can miss the message below; it reads this when it returns.
  const remember =
    target === '/'
      ? Promise.resolve()
      : globalThis.caches
          .open('pebble-open-chat')
          .then((cache) =>
            cache.put('/pending-chat', new Response(JSON.stringify({ profile, at: Date.now() }))),
          )
          .catch(() => undefined);
  event.waitUntil(
    remember
      .then(() => globalThis.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then((windows) => {
        const open = windows.filter(
          (client) => new URL(client.url).origin === globalThis.location.origin,
        );
        if (open.length) {
          if (target !== '/')
            for (const client of open) client.postMessage({ type: 'pebble.open-chat', profile });
          return open[0].focus();
        }
        return globalThis.clients.openWindow(target);
      }),
  );
});
