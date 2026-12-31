// Cache local : après une première utilisation, l'outil fonctionne hors connexion.
const C = 'croquis-v2.2.2', FIXE = /\/assets\//, VERIF = /\/(ort|ocr|models|data)\//;
const memoriser = async (c, q, r) => { if (r.ok && c) try { await c.put(q, r.clone()); } catch { /* stockage privé, quota ou cache indisponible : la lecture continue */ } return r; };
const stock = async (c, q) => memoriser(c, q, await fetch(q));
const ouvrir = () => caches.open(C).catch(() => null);
// Page, scripts, styles et polices : chargés avant que ce script ne prenne la main, donc mis en cache à l'installation.
const prepare = async () => {
  const c = await caches.open(C), base = new URL('./', self.location.href), voir = new Set(), page = await stock(c, base.href); if (!page.ok) throw Error('page');
  const suivre = async (txt, de) => { const l = [...txt.matchAll(/(?:assets\/|\.\/|url\(|[\x60\"'])([\w.-]+\.(?:js|css|woff2))/g)].map(m => new URL('assets/' + m[1], base).href).filter(u => !voir.has(u) && !/html2canvas|purify|index\.es|cyrillic|greek|vietnamese/.test(u)); for (const u of l) { if (voir.has(u)) continue; voir.add(u); const r = await stock(c, u).catch(() => null); if (r?.ok && /\.(js|css)$/.test(u)) await suivre(await r.text(), u); } };
  await suivre(await page.text());
};
// Fichiers lourds au nom stable (modèles, moteurs) : revalidés par étiquette, sans nouveau téléchargement s'ils n'ont pas changé.
const verifie = async q => {
  const c = await ouvrir(), m = c ? await c.match(q).catch(() => undefined) : undefined; if (!m || q.cache === 'reload' || q.cache === 'no-store') return stock(c, q); const tag = m.headers.get('etag'), h = tag ? { 'If-None-Match': tag } : {};
  try { const r = await Promise.race([fetch(q.url, { headers: h, cache: 'no-store' }), new Promise((_, ko) => setTimeout(ko, 4000))]); if (r.status === 200) return memoriser(c, q, r); } catch { /* hors connexion */ } return m;
};
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(prepare().catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('croquis-') && n !== C).map(n => caches.delete(n)))).catch(() => {}).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin) return;
  if (FIXE.test(u.pathname)) e.respondWith(caches.match(q).catch(() => undefined).then(m => m || ouvrir().then(c => stock(c, q))));
  else if (VERIF.test(u.pathname)) e.respondWith(verifie(q));
  else e.respondWith(ouvrir().then(c => stock(c, q)).catch(() => caches.match(q).then(m => m || (q.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
