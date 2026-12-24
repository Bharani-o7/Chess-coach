// Offline support: keeps the app's files so it opens without internet.
// Bump VERSION whenever you change any file, so installed copies update.
const VERSION = 'chess-coach-v32';
const FILES = ['./', 'index.html', 'css/style.css', 'js/engine.js', 'js/vision.js', 'js/vision-live.js', 'js/data.js', 'js/app.js', 'js/update.js', 'js/history.js', 'js/pool.js', 'js/themes.js', 'js/puzzles.js', 'js/famous.js', 'js/account.js', 'js/friends.js', 'js/firebase-config.js', 'login.html',
  'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !isFont) return;
  // network first for our own files (so updates show), cache as fallback when offline
  e.respondWith(
    // no-cache: always check GitHub for a newer file (cheap), so updates show on the next refresh
    (isFont ? fetch(e.request) : fetch(e.request.url, { cache: 'no-cache' })).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});

// tapping a "friend is online" alert opens the app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(x => 'focus' in x); return c ? c.focus() : self.clients.openWindow('./');
  }));
});

// daily streak reminders sent by the GitHub Actions job (scripts/streak-reminders.mjs) through Firebase Cloud Messaging
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (er) { d = { notification: { body: e.data && e.data.text() } }; }
  const n = d.notification || {}, data = d.data || {};
  e.waitUntil(self.registration.showNotification(n.title || data.title || 'Chess coach', { body: n.body || data.body || 'Open the coach to keep your streak.', icon: 'icon-192.png', badge: 'icon-192.png', tag: data.tag || 'streak' }));
});
