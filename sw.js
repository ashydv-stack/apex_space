/**
 * Apex Space - Offline-First Service Worker
 * Safe cache-first strategy for same-origin app shell assets with network fallback.
 */

const CACHE_NAME = 'apex-space-shell-v14';

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './styles/main.css',
  './styles/transitions.css',
  './styles/responsive.css',
  './js/db.js',
  './js/amplify-config.js',
  './js/auth.js',
  './js/bg.js',
  './js/diary.js',
  './js/notes.js',
  './js/social.js',
  './js/ai.js',
  './js/worklog.js',
  './js/timetable.js',
  './js/goals.js',
  './js/buylist.js',
  './js/songs.js',
  './js/streak.js',
  './js/search.js',
  './js/competition.js',
  './js/courses.js',
  './js/library.js',
  './js/mascot.js',
  './js/pomodoro.js',
  './js/command-palette.js',
  './js/app.js',
  './assets/apex-logo.png',
  './assets/companion-batman.png',
  './assets/companion-pikachu.png',
  './assets/companion-pink-ranger.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        APP_SHELL_ASSETS.map((url) => cache.add(url).catch(() => null))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests: serve cached index.html when offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  // Same-origin static assets: cache-first, network fallback + update cache
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached || Response.error());
    })
  );
});
