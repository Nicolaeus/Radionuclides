
const CACHE = 'asnr-fiches-radionucleides-v4';

const FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',

  // Icônes
  './icons/icon.svg',
  './icons/asnr-inspired.svg',

  // Base de données des radionucléides
  './data/index.json',
  './data/lu177.json',
  './data/i123.json',
  './data/i131.json',

  // Spectres
  './assets/spectra/lu177-spectrum-source.png',
  './assets/spectra/lu177-lu177m-spectrum-source.png'
];

// Installation
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(FILES))
  );

  self.skipWaiting();
});

// Activation
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE)
          .map(key => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

// Gestion des requêtes
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request)
        .then(response => {
          if (!response || !response.ok) {
            return response;
          }

          const responseCopy = response.clone();

          caches.open(CACHE).then(cache => {
            cache.put(event.request, responseCopy);
          });

          return response;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
