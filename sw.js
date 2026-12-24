const CACHE_NAME = 'smart-learning-smk-v2';

const CORE_ASSETS = [
  './',
  './index.html',
  './materi.html',
  './simulasi.html',
  './evaluasi.html',
  './diskusi.html',
  './progres.html',
  './guru.html',
  './manifest.json',
  './assets/css/style.css',
  './assets/pdf/ringkasan-jaringan.pdf',
  './assets/vtt/dasar-jaringan.vtt',
  './assets/img/topology-overview.svg',
  './assets/img/hint-topology-guide.svg',
  './assets/img/ip-addressing.svg',
  './assets/img/transmission-media.svg',
  './assets/img/icon-192.svg',
  './assets/img/icon-512.svg',
  './data/topics.json',
  './data/questions.json',
  './data/empathy_messages.json',
  './js/adaptive-engine.js',
  './js/store.js',
  './js/topology-sim.js',
  './js/break-timer.js',
  './js/ui-accessibility.js',
  './js/app-common.js',
  './js/pages/index-page.js',
  './js/pages/materi-page.js',
  './js/pages/simulasi-page.js',
  './js/pages/evaluasi-page.js',
  './js/pages/diskusi-page.js',
  './js/pages/progres-page.js',
  './js/pages/guru-page.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
