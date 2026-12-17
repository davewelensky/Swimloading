const CACHE_NAME = 'swimloading-v14';
const ASSETS_TO_CACHE = [
    '/',
    '/index.html',
    '/welcome.html',
    '/manifest.json',
    '/icons/icon.svg',
    '/icons/icon-192.png',
    '/icons/icon-512.png'
];

// Install: cache core assets
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(ASSETS_TO_CACHE);
        })
    );
    self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames
                    .filter((name) => name !== CACHE_NAME)
                    .map((name) => caches.delete(name))
            );
        })
    );
    self.clients.claim();
});

// Fetch: network-first for HTML and API, cache-first for static assets
self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);

    // Never intercept Supabase or external API requests — always fresh from network.
    // On iOS Safari PWA, intercepting and returning without respondWith() can abort
    // the underlying network request with "TypeError: Load failed".
    if (url.hostname.includes('supabase')) return;
    if (url.hostname.includes('worldtides.info')) return;
    if (url.hostname.includes('open-meteo.com')) return;

    // Never cache internal API calls — they must always be fresh from the server.
    if (url.pathname.startsWith('/api/')) return;
    // Supabase proxy used when a network blocks supabase.co (see sb-fallback.js) — never cache.
    if (url.pathname.startsWith('/sb/')) return;

    // Skip non-GET requests
    if (event.request.method !== 'GET') return;

    // The Aquasharks Lab builder and report engine are many small ES modules that import each other without version strings. The
    // cache-first rule below would pin the first copy of each forever, so a new builder page asks an old module for functions it does
    // not have and the page goes blank. Leave them to the browser (served no-cache, see vercel.json).
    if (url.pathname.startsWith('/aquasharks-lab/')) return;
    // Same for the JAKED Business workspace (/jaked-business/*.js, *.css: ES modules served no-store). Cache-first pinned the
    // first copy forever, so after the 18 Nov 2026 redesign shipped Dave still saw the old design (confirmed root cause).
    if (url.pathname.startsWith('/jaked-business/')) return;

    // Never cache-first these — they're served with Cache-Control: no-cache
    // specifically so an edit is live immediately, no ?v=N bump needed
    // (see CLAUDE.md "Site Sync"). The generic cache-first fallback below
    // ignores HTTP cache headers entirely (it matches Cache Storage, not
    // the network), so without this bypass a returning visitor's first-ever
    // fetch of e.g. site-config.js gets pinned forever — every future edit
    // (a new country, a new challenge) becomes invisible to them until this
    // service worker version changes. Confirmed root cause of a real report:
    // Thailand added to site-config.js's countries list, footer routed a
    // returning visitor to Europe anyway — their site-config.js was stale.
    const NEVER_CACHE_FIRST = ['/site-config.js', '/site-sync.js', '/promos-config.js', '/promos.js',
        '/sl-visit.js', '/explore-search.js', '/admin-analytics.js'];
    if (NEVER_CACHE_FIRST.includes(url.pathname)) {
        event.respondWith(
            fetch(event.request).catch(() => caches.match(event.request))
        );
        return;
    }

    // Network-first for HTML pages (always get latest)
    if (event.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/') {
        event.respondWith(
            fetch(event.request).then((response) => {
                // Cache the fresh response
                if (response.status === 200) {
                    const responseClone = response.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(event.request, responseClone);
                    });
                }
                return response;
            }).catch(() => {
                // Offline: fall back to cache
                return caches.match(event.request);
            })
        );
        return;
    }

    // Cache-first for static assets (icons, images, etc.)
    event.respondWith(
        caches.match(event.request).then((cached) => {
            if (cached) return cached;
            return fetch(event.request).then((response) => {
                // Cache successful responses
                if (response.status === 200) {
                    const responseClone = response.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(event.request, responseClone);
                    });
                }
                return response;
            });
        })
    );
});

// Push: receive notification from server and show it
self.addEventListener('push', (event) => {
    let data = { title: 'SwimLoading', body: '', icon: '/icons/icon-192.png' };

    if (event.data) {
        try {
            data = { ...data, ...event.data.json() };
        } catch (e) {
            data.body = event.data.text();
        }
    }

    const options = {
        body: data.body,
        icon: data.icon || '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        vibrate: [200, 100, 200],
        data: data.data || { url: '/app' },
        tag: data.data?.type || 'swimloading',
        renotify: true
    };

    event.waitUntil(
        self.registration.showNotification(data.title, options)
    );
});

// Notification click: open the app to the relevant page
self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    const targetUrl = event.notification.data?.url || '/app';

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            // If app is already open, focus it and navigate
            for (const client of clientList) {
                if (client.url.includes('/app') && 'focus' in client) {
                    client.focus();
                    client.navigate(targetUrl);
                    return;
                }
            }
            // Otherwise open a new window
            return clients.openWindow(targetUrl);
        })
    );
});
