// Service worker של "הקלפים": שומר את המשחק על המכשיר כדי שייפתח מיד ויעבוד גם בלי אינטרנט.
const VERSION = 'klafim-v7';
const SHELL = ['/', '/app.css?v=7', '/engine.js?v=7', '/cards1.js?v=7', '/cards2.js?v=7', '/cards3.js?v=7', '/cards4.js?v=7', '/app.js?v=7', '/manifest.json', '/icons/icon.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png', '/icons/badge-app-store-he.svg', '/icons/badge-google-play-he.png', '/privacy.html', '/terms.html', '/accessibility.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION)
    .then((c) => Promise.all(SHELL.map((u) => fetch(u, { cache: 'reload' }).then((r) => (r.ok ? c.put(u, r) : null)).catch(() => null))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // קודם מהרשת, כדי שגרסה חדשה תגיע מיד. העמוד השמור רק כשאין אינטרנט.
    const page = /^\/(privacy|terms|accessibility|sheelot-lezugot|sheelot-ledate-rishon|mesimot-lezugot)\.html$/.test(url.pathname) ? url.pathname : '/';
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(page, copy)).catch(() => {}); }
      return res;
    }).catch(() => caches.open(VERSION).then((c) => c.match(page).then((hit) => hit || c.match('/')))));
    return;
  }
  // שאר הקבצים: מהמטמון של הגרסה הזאת בלבד (לא ממטמון ישן), ובמקביל מתעדכנים מהרשת
  e.respondWith(caches.open(VERSION).then((c) => c.match(req).then((hit) => {
    const net = fetch(req).then((res) => {
      if (res.ok) c.put(req, res.clone()).catch(() => {});
      return res;
    }).catch(() => hit);
    return hit || net;
  })));
});
