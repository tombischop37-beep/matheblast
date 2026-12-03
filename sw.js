// Ein Service Worker für die ganze Seite (Scope /):
// Startseite + /blast/ (MatheBlast) + /einhorn/ (Einhorn-Mathe).
const CACHE_NAME = 'matheblast-v42';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.svg',
  '/icon-512.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/blast/index.html',
  '/einhorn/index.html',
  '/assets/fonts/press-start-2p-latin-400-normal.woff2',
  '/assets/fonts/vt323-latin-400-normal.woff2',
  '/assets/fonts/baloo-2-latin-500-normal.woff2',
  '/assets/fonts/baloo-2-latin-700-normal.woff2',
  '/assets/fonts/baloo-2-latin-800-normal.woff2',
  '/assets/preview/blast.webp',
  '/assets/preview/einhorn.webp'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      // Einzeln cachen: ein fehlendes Asset darf die Installation nicht komplett verhindern.
      .then(cache => Promise.allSettled(ASSETS.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      // Alle alten Caches löschen, damit alte Geräte nicht die alte Version auf / zeigen.
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // NIEMALS cachen: externe URLs, APIs, URLs mit Query-Parametern
  if (
    url.origin !== self.location.origin ||
    url.search.length > 0 ||
    url.pathname.includes('/.netlify/') ||
    url.hostname.includes('stripe') ||
    url.hostname.includes('supabase')
  ) {
    e.respondWith(fetch(e.request));
    return;
  }

  // Statische Assets: Cache-first
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(response => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
        }
        return response;
      }).catch(() => {
        // Offline-Fallback für Seitenaufrufe: passende Spiel-Seite, sonst Startseite.
        if (e.request.mode === 'navigate') {
          if (url.pathname.startsWith('/blast/'))   return caches.match('/blast/index.html');
          if (url.pathname.startsWith('/einhorn/')) return caches.match('/einhorn/index.html');
          return caches.match('/index.html');
        }
      });
    })
  );
});
