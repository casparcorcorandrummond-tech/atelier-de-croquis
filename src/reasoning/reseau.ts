/** Réseaux de la synthèse : le graphe d'abord, la simplification ensuite.
 *  Les itinéraires sont suivis sur la lecture brute du réseau de neurones, d'un bord de la carte à l'autre ou jusqu'au pôle.
 *  Une lacune n'est franchie que si elle est courte ; un pont n'est pas une lacune. Chaque tracé garde la part réellement appuyée sur la carte. */
import type { Grid, Pt } from '../core/types';
import { chaikin, dist, fair, lineDist, lineLen, rdp, resample } from '../core/geom';
import { blur, components } from '../recognition/raster';
import { distTo } from './analyse';

export interface Trame { w: number; h: number; c: number; W: number; H: number; D: number; n: number; surf: Float32Array[]; line: Float32Array[] }
/** Grille de travail d'environ 400 mailles : maximum pour les lignes (rien de fin ne disparaît), moyenne pour les surfaces. */
export function trame(g: Grid): Trame {
  const f = Math.max(1, Math.round(Math.max(g.w, g.h) / 400)), w = Math.floor(g.w / f), h = Math.floor(g.h / f), n = w * h;
  const reduire = (a: Float32Array, max: boolean) => { if (f === 1) return a.slice(); const o = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) { const p = a[(y * f + j) * g.w + x * f + i]; v = max ? Math.max(v, p) : v + p / (f * f); } o[y * w + x] = v; } return o; };
  const c = g.k * f; return { w, h, c, n, W: g.w * g.k, H: g.h * g.k, D: Math.max(w, h) * c, surf: g.surf.map(a => reduire(a, false)), line: g.line.map((a, i) => reduire(a, i < 5)) };
}
export const maille = (t: Trame, p: Pt) => Math.min(t.h - 1, Math.max(0, Math.floor(p[1] / t.c))) * t.w + Math.min(t.w - 1, Math.max(0, Math.floor(p[0] / t.c)));
const centre = (t: Trame, i: number): Pt => [(i % t.w + .5) * t.c, (Math.floor(i / t.w) + .5) * t.c];
const auBord = (t: Trame, p: Pt) => Math.min(p[0], p[1], t.W - p[0], t.H - p[1]);

export interface Champ { d: Float32Array; prev: Int32Array }
/** Plus courts chemins depuis une ou plusieurs mailles (tas binaire). */
export function chemins(t: Trame, cout: Float32Array, src: number[]): Champ {
  const { w, h, n } = t, d = new Float32Array(n).fill(1e9), prev = new Int32Array(n).fill(-1), K: number[] = [], V: number[] = [];
  const push = (v: number, i: number) => { let a = K.length; K.push(i); V.push(v); while (a) { const b = (a - 1) >> 1; if (V[b] <= v) break; K[a] = K[b]; V[a] = V[b]; a = b; } K[a] = i; V[a] = v; };
  const pop = (): [number, number] => { const i = K[0], v = V[0], k = K.pop()!, x = V.pop()!, m = K.length; if (m) { let a = 0; for (;;) { let b = 2 * a + 1; if (b >= m) break; if (b + 1 < m && V[b + 1] < V[b]) b++; if (V[b] >= x) break; K[a] = K[b]; V[a] = V[b]; a = b; } K[a] = k; V[a] = x; } return [i, v]; };
  for (const s of src) { d[s] = 0; push(0, s); }
  while (K.length) { const [i, v] = pop(); if (v > d[i] + 1e-4) continue; const x = i % w, y = (i - x) / w;
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { if (!a && !b || x + a < 0 || y + b < 0 || x + a >= w || y + b >= h) continue; const j = i + b * w + a, q = d[i] + cout[j] * (a && b ? 1.414 : 1); if (q < d[j] - 1e-4) { d[j] = q; prev[j] = i; push(q, j); } } }
  return { d, prev };
}
const remonter = (F: Champ, i: number, stop?: Uint8Array) => { const o: number[] = []; for (let k = i; k >= 0; k = F.prev[k]) { o.push(k); if (stop?.[k]) break; } return o; };

/** Points où un réseau sort du cadre : une sortie par amas de mailles proches du bord. */
export function sorties(t: Trame, M: Uint8Array, bande = 5): number[] {
  const { w, h, n } = t, m = new Uint8Array(n); for (let i = 0; i < n; i++) if (M[i]) { const x = i % w, y = (i - x) / w; if (Math.min(x, y, w - 1 - x, h - 1 - y) < bande) for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) if (x + a >= 0 && y + b >= 0 && x + a < w && y + b < h) m[i + b * w + a] = 1; }
  return components(m, w, h).C.filter(c => c.lab).map(c => { const L = c.px.filter(i => M[i]), e = (i: number) => { const x = i % w, y = (i - x) / w; return Math.min(x, y, w - 1 - x, h - 1 - y); }, mn = Math.min(...L.map(e)), B = L.filter(i => e(i) <= mn + 1), X = B.reduce((s, i) => s + i % w, 0) / B.length, Y = B.reduce((s, i) => s + Math.floor(i / w), 0) / B.length; return B.reduce((b, i) => Math.hypot(i % w - X, Math.floor(i / w) - Y) < Math.hypot(b % w - X, Math.floor(b / w) - Y) ? i : b); });
}
/** Un tracé retenu : mailles, part appuyée sur la carte, plus longue lacune (en part de la carte), intérêt. */
export interface Trace { px: number[]; l: Pt[]; appui: number; lacune: number; note: number; larg?: number; rang?: number }
export interface Regle {
  cout: Float32Array;            // coût de traversée d'une maille
  sur: Uint8Array;               // maille appuyée sur la carte
  valeur?: Float32Array;         // intérêt d'une maille (rang de la route, largeur de l'eau)
  pont?: Uint8Array;             // eau large : une route y est peut-être sur un pont, la lacune compte pour moitié
  evite?: Pt[][];                // axes déjà dessinés que l'on ne double pas
  prio?: Set<number>;            // sorties à raccorder d'abord : bouts d'une voie rapide
  n: number; min: number; appui?: number; lacune?: number; doublon?: number; libre?: boolean; // libre : peut former un réseau séparé
}
/** Arbre d'itinéraires : le meilleur tracé d'abord, puis ceux qui s'y raccordent. Chaque ajout doit apporter une longueur nouvelle et bien appuyée. */
export function itineraires(t: Trame, S: number[], noyau: number | null, R: Regle): Trace[] {
  const { w, h, n, c, D } = t, F = S.map(s => chemins(t, R.cout, [s])), pris = new Uint8Array(n), out: Trace[] = [], reste = new Set(S.map((_, i) => i)); if (noyau !== null) pris[noyau] = 1;
  const pres = new Uint8Array(n), marque = (l: Pt[], r: number) => { for (const p of resample(l, c)) { const x = Math.floor(p[0] / c), y = Math.floor(p[1] / c); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (a * a + b * b <= r * r && x + a >= 0 && y + b >= 0 && x + a < w && y + b < h) pres[(y + b) * w + x + a] = 1; } }, ray = Math.max(2, Math.round((R.doublon ?? .03) * D / c)); for (const l of R.evite || []) marque(l, ray);
  const note = (px: number[]): Trace | null => { let ok = 0, vide = 0, pire = 0, v = 0, neuf = 0; for (const i of px) { if (R.sur[i]) { ok++; vide = 0; } else { vide += R.pont?.[i] ? .5 : 1; pire = Math.max(pire, vide); } if (!pres[i]) { neuf++; v += R.valeur ? R.valeur[i] : R.sur[i]; } }
    const ap = ok / px.length, L = px.length * c; if (L < R.min * D || neuf * c < R.min * D * .8 || neuf / px.length < .45 || ap < (R.appui ?? .85) || pire * c > (R.lacune ?? .05) * D) return null; return { px, l: [], appui: ap, lacune: pire * c / D, note: v }; };
  while (out.length < R.n && reste.size) { let best: { T: Trace; i: number; j: number } | null = null; const joint = out.length > 0 || noyau !== null;
    for (const i of reste) { if (joint) { let e = -1; for (let k = 0; k < n; k++) if (pris[k] && (e < 0 || F[i].d[k] < F[i].d[e])) e = k; const T = e >= 0 ? note(remonter(F[i], e)) : null; if (T && R.prio?.has(S[i])) T.note += 1e5; if (T && (!best || T.note > best.T.note)) best = { T, i, j: -1 }; }
      if (!joint || R.libre) for (const j of reste) if (j > i) { const T = note(remonter(F[i], S[j])); if (T && !T.px.some(k => pris[k]) && (!best || T.note > best.T.note)) best = { T, i, j }; } }
    if (!best) break; const { T, i, j } = best; reste.delete(i); if (j >= 0) reste.delete(j); T.l = T.px.map(k => centre(t, k)); out.push(T); for (const k of T.px) pris[k] = 1; marque(T.l, ray); }
  return out;
}
/** Mise au net : lissage borné, extrémités menées au cadre, embranchements recollés sur le tronc. */
export function nettoyer(t: Trame, T: Trace[], sigma = 3.2, ecart = .008, troncs: Pt[][] = []): Trace[] {
  const { c, D, W, H } = t, fait: Pt[][] = [...troncs];
  return T.map(x => { let l = fair(resample(x.l, c * 1.5), sigma, D * ecart);
    const cadre = (a: Pt[]) => { const p = a[0], e = auBord(t, p); if (e > c * 7) return a; let k0 = 0; while (k0 < a.length - 12 && k0 < 30 && auBord(t, a[k0]) < c * 7) k0++; if (auBord(t, a[k0]) < c * 14) { a = a.slice(k0); return versBord(a); } return versBord(a); }, versBord = (a: Pt[]): Pt[] => { const p = a[0], o = a[Math.min(a.length - 1, 6)], q = dist(p, o) || 1, u = (p[0] - o[0]) / q, v = (p[1] - o[1]) / q, k = Math.min(u < 0 ? p[0] / -u : u > 0 ? (W - p[0]) / u : 1e9, v < 0 ? p[1] / -v : v > 0 ? (H - p[1]) / v : 1e9); if (k < c * 14) return [[p[0] + u * k, p[1] + v * k] as Pt, ...a]; const m = [p[0], W - p[0], p[1], H - p[1]], z = m.indexOf(Math.min(...m)); return [[z === 0 ? 0 : z === 1 ? W : p[0], z === 2 ? 0 : z === 3 ? H : p[1]] as Pt, ...a]; };
    const joint = (a: Pt[]) => { let b: Pt | null = null, m = c * 6; if (auBord(t, a[0]) < c * 2) return a; for (const f of fait) for (const q of resample(f, c * .5)) { const d = dist(q, a[0]); if (d < m) { m = d; b = q; } } return b ? [b, ...a.slice(dist(a[0], b) < c ? 1 : 0)] : a; };
    const bouts = (g: (a: Pt[]) => Pt[]) => { l = g(g(l).reverse()).reverse(); }; bouts(cadre); bouts(joint); l = chaikin(rdp(l, D * .002), 2); fait.push(l); return { ...x, l }; });
}
/** Carrefour du pôle : la maille où passent le plus d'itinéraires entre sorties, à proximité du centre repéré. */
export function carrefour(t: Trame, S: number[], cout: Float32Array, sur: Uint8Array, p: Pt, rayon: number): number | null {
  const N = new Float32Array(t.n), F = S.slice(0, 14).map(s => chemins(t, cout, [s])); F.forEach((f, i) => { for (let j = i + 1; j < F.length; j++) for (const k of remonter(f, S[j])) N[k]++; });
  let b = -1, v = 0; for (let k = 0; k < t.n; k++) if (sur[k]) { const d = dist(centre(t, k), p); if (d > rayon) continue; const q = (N[k] + .5) * (1 - .6 * d / rayon); if (q > v) { v = q; b = k; } } return b < 0 ? null : b;
}
/** Composantes d'un réseau épais ou à échangeurs : pour chacune, l'axe le plus long. */
export function axes(t: Trame, p: Float32Array, seuil: number, min: number, n: number): Trace[] {
  const { w, h, c, D } = t, m = Uint8Array.from(p, v => +(v > seuil)), g = Uint8Array.from(distTo(m, w, h), v => +(v < 4)), out: Trace[] = [];
  for (const k of components(g, w, h).C) { if (!k.lab || k.px.length * c < min * D) continue; const L = k.px.filter(i => m[i]); if (!L.length) continue; const cout = new Float32Array(t.n).fill(400); for (const i of k.px) cout[i] = 1 + 3 * (1 - p[i]); const loin = (s: number) => { const F = chemins(t, cout, [s]); return { F, e: L.reduce((b, i) => F.d[i] < 300 * t.w && F.d[i] > F.d[b] ? i : b, s) }; }, a = loin(L[0]).e, { F, e } = loin(a), px = remonter(F, e); if (px.length * c < min * D) continue;
    out.push({ px, l: px.map(i => centre(t, i)), appui: px.filter(i => m[i]).length / px.length, lacune: 0, note: px.length }); }
  return out.sort((a, b) => b.note - a.note).slice(0, n);
}
export interface Eaux { eau: Uint8Array; corps: { px: number[]; marais: boolean; plein: number }[]; rivieres: Trace[]; largeur: Float32Array }
/** Eau : on sépare les grandes étendues, les eaux compartimentées (marais, salines, bassins) et les cours d'eau, suivis comme un réseau. */
export function eaux(t: Trame): Eaux {
  const { w, h, n, c, D } = t, eau = new Uint8Array(n), sg = D / c * .024; for (let i = 0; i < n; i++) eau[i] = +(t.surf[1][i] > .5 || t.line[4][i] > .5);
  // étendue : là où l'eau domine encore après un flou plus large que n'importe quel fleuve de la carte
  const large = blur(Float32Array.from(eau), w, h, sg), corps: Eaux['corps'] = [], dans = new Uint8Array(n), terre = distTo(Uint8Array.from(eau, v => +!v), w, h);
  for (const k of components(Uint8Array.from(large, v => +(v > .6)), w, h).C) { if (!k.lab || k.px.length < n * .004) continue; const m = new Uint8Array(n); for (const i of k.px) m[i] = 1; const d = distTo(m, w, h), px: number[] = []; let a = 0, ray = 0; for (let i = 0; i < n; i++) if (d[i] < sg * 1.6 && (eau[i] || m[i])) { px.push(i); a += eau[i]; ray = Math.max(ray, terre[i]); }
    const plein = a / px.length, dig = px.filter(i => m[i] && t.surf[1][i] < .8).length / px.length, marais = dig > .12; if (!marais || plein > .5) { corps.push({ px, marais, plein: dig }); for (const i of px) dans[i] = 1; } }
  // cours d'eau : hors des étendues ; le milieu du lit coûte moins que les bords
  const lit = Uint8Array.from(eau, (v, i) => +(v && !dans[i])), rive = distTo(Uint8Array.from(lit, v => +!v), w, h), cout = new Float32Array(n), val = new Float32Array(n); for (let i = 0; i < n; i++) { cout[i] = dans[i] ? 30 : lit[i] ? 1 + 4 / (1 + rive[i]) : 14; val[i] = lit[i] ? rive[i] * rive[i] : 0; /* au carré : à une confluence, le tracé suit le lit le plus large */ }
  const M = new Uint8Array(n); for (let i = 0; i < n; i++) M[i] = lit[i]; let S = sorties(t, M, 4); if (corps.length) { const b = distTo(dans, w, h), m = Uint8Array.from(lit, (v, i) => +(v && b[i] < 3 && rive[i] >= 2)); for (const k of components(m, w, h).C) if (k.lab && k.px.length > 5) S.push(k.px.reduce((x, i) => rive[i] > rive[x] ? i : x, k.px[0])); }
  S = S.map(s => { let b = s; const x = s % w, y = (s - x) / w; for (let j = -5; j < 6; j++) for (let i = -5; i < 6; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h && rive[Y * w + X] > rive[b]) b = Y * w + X; } return b; }).sort((a, b) => rive[b] - rive[a]).filter((s, i, A) => A.findIndex(z => dist(centre(t, z), centre(t, s)) < D * .02) === i).slice(0, 12);
  const T = itineraires(t, S, null, { cout, sur: lit, valeur: val, n: 4, min: .16, appui: .8, lacune: .06, doublon: .02, libre: true });
  for (const x of T) { const q = x.px.map(i => rive[i]).filter(v => v > 0).sort((a, b) => a - b); x.larg = (q[Math.floor(q.length / 2)] || 1) * 2 * c; }
  return { eau, corps, rivieres: T, largeur: rive };
}
/** Position d'un point et angle pour écrire un nom le long d'une ligne, sur sa portion la plus droite proche du milieu. */
export function surLigne(l: Pt[], D: number, long: number, gene: Pt[][] = []): { p: Pt; a: number } {
  const q = resample(l, D * .01), k = Math.max(2, Math.round(long / (D * .01) / 2)); let b = Math.floor(q.length / 2), v = -1e9;
  for (let i = k; i < q.length - k; i++) { const A = q[i - k], B = q[i + k], e = Math.max(...q.slice(i - k, i + k + 1).map(p => lineDist(p, [A, B]))), s = -e / D * 40 - Math.abs(i / q.length - .5) * .8 - (Math.min(q[i][0], q[i][1]) < D * .08 ? 1 : 0) - gene.reduce((s, g) => s + [i - k, i, i + k].filter(j => lineDist(q[j], g) < D * .022).length * .5, 0); if (s > v) { v = s; b = i; } }
  const A = q[Math.max(0, b - k)], B = q[Math.min(q.length - 1, b + k)]; let a = Math.atan2(B[1] - A[1], B[0] - A[0]); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; return { p: q[b], a };
}
export { lineLen };
