// Exécute le prototype v1 archivé (« Tracer les contours seulement ») sur les images de test.
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'); const [, , dir, out, ...ids] = process.argv;
const b = await chromium.launch(); 
for (const id of ids) { const p = await b.newPage({ viewport: { width: 1400, height: 950 } }); await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + resolve('archive/prototype-v1/index.html')); await p.fill('#lieu', id.split('_')[0]);
  await p.setInputFiles('#file', `${dir}/${id}.jpg`); await p.waitForFunction(() => /Image charg/.test(document.querySelector('#st').textContent)); const t = Date.now(); await p.click('#b-seg'); await p.waitForFunction(() => /zones tracées|échoué/.test(document.querySelector('#st').textContent), null, { timeout: 120000 });
  const st = await p.textContent('#st'); const leg = await p.evaluate(() => window.__t.S.items.map(i => i.label + ' [' + window.__t.S.objs.filter(o => o.item === i.id).length + ']')); const png = await p.evaluate(async () => { const b = await window.__t.png(); const i = await createImageBitmap(b), c = document.createElement('canvas'); c.width = 1500; c.height = Math.round(1500 * i.height / i.width); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .85).split(',')[1]; });
  writeFileSync(`${out}/${id}_v1.jpg`, Buffer.from(png, 'base64')); console.log(id, Date.now() - t, 'ms', st, leg); await p.close(); }
await b.close();
