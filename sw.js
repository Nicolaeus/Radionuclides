const CACHE = 'asnr-fiches-radionucleides-v7';
const SHELL = ['./', './index.html', './styles.css', './app.js', './manifest.webmanifest', './icons/icon.svg', './icons/asnr-inspired.svg'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    const indexResponse = await fetch('./data/index.json');
    if (!indexResponse.ok) throw new Error('Index radionucléides indisponible');
    const index = await indexResponse.clone().json();
    await cache.put('./data/index.json', indexResponse);
    const files = Array.isArray(index.files) ? index.files : [];
    const sheets = await Promise.all(files.map(async file => {
      const path = `./data/${file}`;
      const response = await fetch(path);
      if (!response.ok) throw new Error(`Fiche indisponible : ${file}`);
      await cache.put(path, response.clone());
      return response.json();
    }));
    const spectra = sheets.flatMap(sheet => Object.values(sheet.spectra || {}).filter(item => item && typeof item === 'object' && item.image).map(item => item.image));
    if (spectra.length) await cache.addAll([...new Set(spectra.map(path => path.startsWith('./') ? path : `./${path}`))]);
  })());
  self.skipWaiting();
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;
    try {
      const response = await fetch(event.request);
      if (response.ok && new URL(event.request.url).origin === self.location.origin) {
        const cache = await caches.open(CACHE);
        await cache.put(event.request, response.clone());
      }
      return response;
    } catch (error) {
      if (event.request.mode === 'navigate') return (await caches.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
