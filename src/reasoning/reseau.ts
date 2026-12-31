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
export interface Trace { px: number[]; l: Pt[]; appui: number; lacune: number; note: number; larg?: number; rang?: number; relie?: boolean; compte?: number; coupe?: boolean } // relie : le premier point est sur un tracé déjà retenu ; compte : lacune, l'eau comptant pour moitié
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
export function itineraires(t: Trame, S0: number[], noyau: number | null, R: Regle, memo?: Map<number, Champ>): Trace[] {
  const { w, h, n, c, D } = t, S = borner(t, S0, R.valeur || R.sur, [...R.prio || []].filter(s => S0.includes(s))), F = S.map(s => memo?.get(s) || chemins(t, R.cout, [s])), pris = new Uint8Array(n), out: Trace[] = [], reste = new Set(S.map((_, i) => i)); if (noyau !== null) pris[noyau] = 1;
  const pres = new Uint8Array(n), marque = (l: Pt[], r: number) => { for (const p of resample(l, c)) { const x = Math.floor(p[0] / c), y = Math.floor(p[1] / c); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (a * a + b * b <= r * r && x + a >= 0 && y + b >= 0 && x + a < w && y + b < h) pres[(y + b) * w + x + a] = 1; } }, ray = Math.max(2, Math.round((R.doublon ?? .03) * D / c)); for (const l of R.evite || []) marque(l, ray);
  const note = (px: number[]): Trace | null => { let ok = 0, vide = 0, vrai = 0, pireV = 0, pire = 0, v = 0, neuf = 0; for (const i of px) { if (R.sur[i]) { ok++; vide = vrai = 0; } else { vrai++; pireV = Math.max(pireV, vrai); vide += R.pont?.[i] ? .5 : 1; pire = Math.max(pire, vide); } if (!pres[i]) { neuf++; v += R.valeur ? R.valeur[i] : R.sur[i]; } }
    const ap = ok / px.length, L = px.length * c; if (L < R.min * D || neuf * c < R.min * D * .8 || neuf / px.length < .45 || ap < (R.appui ?? .85) || pire * c > (R.lacune ?? .05) * D) return null; return { px, l: [], appui: ap, lacune: pireV * c / D, note: v }; };
  while (out.length < R.n && reste.size) { let best: { T: Trace; i: number; j: number } | null = null; const joint = out.length > 0 || noyau !== null;
    for (const i of reste) { if (joint) { let e = -1; for (let k = 0; k < n; k++) if (pris[k] && (e < 0 || F[i].d[k] < F[i].d[e])) e = k; const T = e >= 0 ? note(remonter(F[i], e)) : null; if (T && R.prio?.has(S[i])) { if (T.lacune * D > c * 2 && !T.px.every(k => R.sur[k] || R.pont?.[k])) continue; T.note += 1e5; } /* bout de voie rapide : le raccord doit être lu, une lacune d'au plus deux mailles */ if (T && (!best || T.note > best.T.note)) best = { T, i, j: -1 }; }
      if (!joint || R.libre) for (const j of reste) if (j > i) { const T = note(remonter(F[i], S[j])); if (T && !T.px.some(k => pris[k]) && (!best || T.note > best.T.note)) best = { T, i, j }; } }
    if (!best) break; const { T, i, j } = best; reste.delete(i); if (j >= 0) reste.delete(j); T.l = T.px.map(k => centre(t, k)); T.relie = j < 0 && joint; out.push(T); for (const k of T.px) pris[k] = 1; marque(T.l, ray); }
  return out;
}
/** Appui réel d'un tracé fini : part à portée des signes lus, et plus longue portion sans signe. Mesuré sur la géométrie dessinée, jamais sur le chemin d'avant lissage. */
export function mesurer(t: Trame, l: Pt[], loin: Float32Array, pont?: Uint8Array, tol = 3.5): { appui: number; lacune: number; compte: number } {
  const pas = .5, q = resample(l, t.c * pas); let ok = 0, vide = 0, pese = 0, pire = 0, pireP = 0, debut = 0;
  q.forEach((p, i) => { const k = maille(t, p); if (loin[k] <= tol) { ok++; vide = pese = 0; debut = i + 1; } else { vide += pas; pese += pont?.[k] ? pas / 2 : pas; const marge = (debut > 0 ? tol : 0) + (i < q.length - 1 ? tol : 0); pire = Math.max(pire, vide + marge); pireP = Math.max(pireP, pese + marge); } });
  return { appui: ok / q.length, lacune: pire * t.c / t.D, compte: pireP * t.c / t.D };
}
export interface Net { sur: Uint8Array; pont?: Uint8Array; lacune: number; sigma?: number; ecart?: number; troncs?: Pt[][] }
function couper(t: Trame, l: Pt[], loin: Float32Array, min: number): Pt[][] { const o: Pt[][] = []; let a: Pt[] = [], trou = 0; for (const p of resample(l, t.c)) { if (loin[maille(t, p)] <= 2) { if (trou > 3 && a.length) { o.push(a.slice(0, -3)); a = []; } trou = 0; a.push(p); } else { trou++; if (trou <= 3) a.push(p); } } if (a.length) o.push(a); return o.filter(x => lineLen(x) >= min); }
/** Mise au net : lissage borné, extrémités menées au cadre, embranchements recollés sur le tronc. Le résultat est re-mesuré : s'il s'éloigne des signes lus, on revient au chemin brut ; si celui-ci dépasse aussi la lacune permise, il est coupé à cet endroit. */
export function nettoyer(t: Trame, T: Trace[], R: Net): Trace[] {
  const { c, D, W, H } = t, fait: Pt[][] = [...R.troncs || []], loin = distTo(R.sur, t.w, t.h), out: Trace[] = [];
  const vide = (a: Pt, b: Pt, tol: number) => { let v = 0, m = 0; for (const p of resample([a, b], c * .5)) { v = loin[maille(t, p)] <= tol ? 0 : v + .5; m = Math.max(m, v); } return m; };
  const droit = (a: Pt[]): Pt[] => { const p = a[0], m = [p[0], W - p[0], p[1], H - p[1]], e = Math.min(...m), z = m.indexOf(e); return e > c * 5.5 ? a : [[z === 0 ? 0 : z === 1 ? W : p[0], z === 2 ? 0 : z === 3 ? H : p[1]] as Pt, ...a]; };
  // vers le cadre : dans la direction du tracé si les signes lus la confirment, sinon au plus court et sur cinq mailles au plus
  const cadre = (a0: Pt[]): Pt[] => { if (auBord(t, a0[0]) > c * 7) return a0; let k0 = 0; while (k0 < a0.length - 12 && k0 < 30 && auBord(t, a0[k0]) < c * 7) k0++; const a = a0.slice(k0), p = a[0], o = a[Math.min(a.length - 1, 6)], q = dist(p, o) || 1, u = (p[0] - o[0]) / q, v = (p[1] - o[1]) / q, k = Math.min(u < 0 ? p[0] / -u : u > 0 ? (W - p[0]) / u : 1e9, v < 0 ? p[1] / -v : v > 0 ? (H - p[1]) / v : 1e9), b: Pt = [p[0] + u * k, p[1] + v * k]; return k < c * 26 && vide(p, b, 3) <= 6 ? [b, ...a] : droit(a0); };
  // vers le tronc : si le graphe y menait déjà, ou si les signes lus vont jusque-là ; sinon le bout reste libre
  const joint = (a: Pt[], relie: boolean): Pt[] => { let b: Pt | null = null, m = c * 6; if (auBord(t, a[0]) < c * 2) return a; for (const f of fait) for (const q of resample(f, c * .5)) { const d = dist(q, a[0]); if (d < m) { m = d; b = q; } } return b && (relie || m < c || vide(a[0], b, 1.5) === 0) ? [b, ...a.slice(m < c ? 1 : 0)] : a; };
  for (const x of T) { const essai = (sigma: number, ecart: number, bord: (a: Pt[]) => Pt[]): Trace => { let l = fair(resample(x.l, c * 1.5), sigma, ecart); l = bord(bord(l).reverse()).reverse(); l = joint(joint(l, !!x.relie).reverse(), false).reverse(); l = chaikin(rdp(l, D * .002), 2); const q = mesurer(t, l, loin, R.pont); return { ...x, l, appui: Math.min(x.appui, q.appui), lacune: Math.max(x.lacune, q.lacune), compte: q.compte }; };
    let y = essai(R.sigma ?? 3.2, D * (R.ecart ?? .008), cadre); if (y.compte! > R.lacune) y = essai(1.2, c, droit); if (y.compte! <= R.lacune) { fait.push(y.l); out.push(y); continue; }
    // lacune trop longue : on ne la dessine pas. Les parties lues de part et d'autre restent, et l'interruption est visible
    for (const l of couper(t, y.l, loin, D * .12)) { const m = mesurer(t, l, loin, R.pont); if (m.compte > R.lacune) continue; fait.push(l); out.push({ ...y, l, ...m, coupe: true }); } }
  return out;
}
/** Sorties retenues : bornées, pour que le calcul reste court sur téléphone même si le bord de la carte est bruité. Les bouts prioritaires d'abord, puis les mieux appuyées. */
export const MAX_SORTIES = 14;
export function borner(t: Trame, S: number[], val: ArrayLike<number>, prio: number[] = [], max = MAX_SORTIES): number[] {
  const { w, h } = t, force = (s: number) => { const x = s % w, y = (s - x) / w; let v = 0; for (let j = -8; j < 9; j++) for (let i = -8; i < 9; i++) if (x + i >= 0 && y + j >= 0 && x + i < w && y + j < h) v += val[(y + j) * w + x + i]; return v; };
  const P = [...new Set(prio)].slice(0, 6), Q = [...new Set(S)].filter(s => !P.includes(s)).slice(0, 400).map(s => [s, force(s)]).sort((a, b) => b[1] - a[1]).map(a => a[0]); return [...P, ...Q].slice(0, max);
}
/** Carrefour du pôle : la maille où passent le plus d'itinéraires entre sorties, à proximité du centre repéré. */
export function carrefour(t: Trame, S: number[], cout: Float32Array, sur: Uint8Array, p: Pt, rayon: number, memo?: Map<number, Champ>): number | null {
  const N = new Float32Array(t.n), F = S.slice(0, MAX_SORTIES).map(s => { const f = memo?.get(s) || chemins(t, cout, [s]); memo?.set(s, f); return f; }); F.forEach((f, i) => { for (let j = i + 1; j < F.length; j++) for (const k of remonter(f, S[j])) N[k]++; });
  let b = -1, v = 0; for (let k = 0; k < t.n; k++) if (sur[k]) { const d = dist(centre(t, k), p); if (d > rayon) continue; const q = (N[k] + .5) * (1 - .6 * d / rayon); if (q > v) { v = q; b = k; } } return b < 0 ? null : b;
}
/** Composantes d'un réseau épais ou à échangeurs : pour chacune, l'axe le plus long. */
export function axes(t: Trame, p: Float32Array, seuil: number, min: number, n: number): Trace[] {
  const { w, h, c, D } = t, m = Uint8Array.from(p, v => +(v > seuil)), g = Uint8Array.from(distTo(m, w, h), v => +(v < 4)), out: Trace[] = [];
  for (const k of components(g, w, h).C.filter(k => k.lab && k.px.length * c >= min * D).sort((a, b) => b.px.length - a.px.length).slice(0, 8)) { const L = k.px.filter(i => m[i]); if (!L.length) continue; const cout = new Float32Array(t.n).fill(400); for (const i of k.px) cout[i] = 1 + 3 * (1 - p[i]); const loin = (s: number) => { const F = chemins(t, cout, [s]); return { F, e: L.reduce((b, i) => F.d[i] < 300 * t.w && F.d[i] > F.d[b] ? i : b, s) }; }, a = loin(L[0]).e, { F, e } = loin(a), px = remonter(F, e); if (px.length * c < min * D) continue;
    let vide = 0, pire = 0; for (const i of px) { vide = m[i] ? 0 : vide + 1; pire = Math.max(pire, vide); }
    out.push({ px, l: px.map(i => centre(t, i)), appui: px.filter(i => m[i]).length / px.length, lacune: pire * c / D, note: px.length }); }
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
