// Enregistre la sortie brute du réseau et de l'OCR pour rejouer l'analyse hors navigateur. usage : node dump-grids.mjs URL IMAGES SORTIE ids...
import { createRequire } from 'node:module'; import { writeFileSync, mkdirSync } from 'node:fs'; import { gzipSync } from 'node:zlib';
const { chromium } = createRequire(import.meta.url)('playwright'), [, , url, dir, out, ...ids] = process.argv; mkdirSync(out, { recursive: true });
const b = await chromium.launch(), ctx = await b.newContext({ serviceWorkers: 'block' });
for (const id of ids) { const p = await ctx.newPage(); await p.goto(url); await p.setInputFiles('.drop input', `${dir}/${id}.jpg`); await p.waitForSelector('.drop img'); await p.click('text=Générer mon croquis'); await p.waitForSelector('[data-testid=croquis], [role=alert]', { timeout: 240000 });
  const r = await p.evaluate(() => { const r = window.__atelier?.raw; if (!r) return null; const e = a => { const u = new Uint8Array(a.length); for (let i = 0; i < u.length; i++) u[i] = Math.round(Math.min(1, Math.max(0, a[i])) * 255); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }; return { ...r, grid: { ...r.grid, surf: r.grid.surf.map(e), line: r.grid.line.map(e) } }; });
  if (r) writeFileSync(`${out}/${id}.json.gz`, gzipSync(JSON.stringify(r))); console.log(id, r ? 'ok' : 'échec'); await p.close(); }
await b.close();
