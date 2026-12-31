// Cache local : après une première utilisation, l'outil fonctionne hors connexion.
const C = 'croquis-v2.0.0', KEEP = /\/(assets|ort|ocr|models|data)\//;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const put = r => { if (r.ok) { const q = r.clone(); caches.open(C).then(c => c.put(e.request, q)); } return r; };
  if (KEEP.test(u.pathname)) e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(put)));
  else e.respondWith(fetch(e.request).then(put).catch(() => caches.match(e.request).then(m => m || caches.match('./'))));
});
