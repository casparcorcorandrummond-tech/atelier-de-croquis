// Rejoue analyse + interprétation sur des grilles enregistrées (dump-grids.mjs), sans navigateur.
// Assembler avec esbuild (--bundle --platform=node --format=esm, tesseract.js remplacé par un module vide,
// import.meta.env.BASE_URL défini à "/"), puis : node replay.mjs GRILLES SORTIE mode "sujet" ids…
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
(globalThis as any).location = { href: 'http://x/' }; (globalThis as any).fetch = async () => ({ ok: true, json: async () => JSON.parse(readFileSync('public/data/communes.json', 'utf8')) });
if (process.env.SEUILS) Object.assign((await import('../src/reasoning/analyse')).SEUIL, JSON.parse(process.env.SEUILS));
const [, , dir, out, mode, subject, ...ids] = process.argv; mkdirSync(out, { recursive: true });
const { tempsTrace } = await import('../src/reasoning/synthese'), { calageExact } = await import('../src/recognition/georef'); const { build } = await import('../src/core/pipeline'), { renderSheet } = await import('../src/render/render');
const ctr = (process.env.CENTRE || undefined)?.split(',').map(Number); // centre exact d'un exemple intégré
for (const id of ids) { const r = JSON.parse(gunzipSync(readFileSync(`${dir}/${id}.json.gz`)).toString()), d = (s: string) => Float32Array.from(Buffer.from(s, 'base64'), v => v / 255); r.grid.surf = r.grid.surf.map(d); r.grid.line = r.grid.line.map(d);
  const t = Date.now(), { project: P } = await build(r, { mode: mode as any, place: process.env.LIEU || '', subject, ...(ctr ? { geo: calageExact(ctr[0], ctr[1], 9783.93962, r.W, r.H), source: 'IGN, Plan IGN v2, extrait diffusé par la Géoplateforme, Licence Ouverte 2.0' } : {}) }), V = P.features.filter(f => !f.hidden && f.kind !== 'label'), its = P.interp.items.filter(i => !i.hidden).length;
  writeFileSync(`${out}/${id}.json`, JSON.stringify({ project: P })); writeFileSync(`${out}/${id}.svg`, renderSheet(P).svg);
  if (process.env.V) console.log(`\n## ${id} ${Date.now() - t} ms | ${P.interp.title}\n   ? ${P.interp.problematique}\n` + P.interp.parts.map(p => `   ${p.title}\n` + P.interp.items.filter(i => i.part === p.id && !i.hidden).map(i => '      - ' + i.label).join('\n')).join('\n'));
  console.log(`${id} entrées=${its} objets=${V.length} minutes=${tempsTrace(P).min}-${tempsTrace(P).max} incertains=${V.filter(f => f.status === 'incertain').length} sommets=${V.reduce((s, f) => s + f.rings.reduce((a, q) => a + q.length, 0), 0)}`); }
