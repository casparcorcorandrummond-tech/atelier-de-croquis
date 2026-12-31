/** Témoins indépendants du réseau de neurones, mesurés sur les pixels de la carte.
 *  Sur une vraie TOP 25, le réseau prend le quadrillage de coordonnées pour une voie ferrée ou une rivière, et un chemin noir pour un rail. */
import type { Grid, Pt } from '../core/types';
import { blur, components } from './raster';
export interface Droite { vertical: boolean; a: number; b: number; part: number } // vertical : x = a + b·y ; sinon y = a + b·x
type Img = { width: number; height: number; data: Uint8ClampedArray };
/** Quadrillage : trait mince, parfaitement droit, presque parallèle au cadre et traversant toute la feuille. Une rivière ou une voie ferrée ne réunit pas ces quatre critères. */
export const GRILLE = { part: .56, pente: .12, contraste: 10 };
export function quadrillage({ width: W, height: H, data }: Img, seuil = GRILLE.part): Droite[] {
  const mn = new Uint8Array(W * H); for (let i = 0; i < mn.length; i++) mn[i] = Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  const out: Droite[] = [];
  for (const vertical of [true, false]) {
    const L = vertical ? H : W, T = vertical ? W : H, at = vertical ? (t: number, l: number) => mn[l * W + t] : (t: number, l: number) => mn[t * W + l], pas = Math.max(2, Math.round(L / 260)), n = Math.floor(L / pas), R = new Uint8Array(n * T);
    // crête : plus sombre ou plus bleue que ses deux voisines, à 4 pixels de part et d'autre
    for (let j = 0; j < n; j++) for (let t = 4; t < T - 4; t++) { const v = at(t, j * pas); if (v + GRILLE.contraste < Math.min(at(t - 4, j * pas), at(t + 4, j * pas))) R[j * T + t] = 1; }
    const S: { a: number; d: number; s: number }[] = [], D = Math.round(GRILLE.pente * L);
    for (let d = -D; d <= D; d++) { const dec = Int32Array.from({ length: n }, (_, j) => Math.round(d * j / n)); for (let a = 4; a < T - 4; a++) { if (a + d < 4 || a + d >= T - 4) continue; let s = 0; for (let j = 0; j < n; j++) { s += R[j * T + a + dec[j]]; if (j === n >> 2 && s < n * .08) break; } if (s >= n * seuil) S.push({ a, d, s }); } }
    S.sort((x, y) => y.s - x.s); const K: typeof S = []; for (const x of S) if (!K.some(k => Math.min(Math.abs(k.a - x.a), Math.abs(k.a + k.d - x.a - x.d), Math.abs(k.a + k.d / 2 - x.a - x.d / 2)) < 8)) K.push(x);
    for (const k of K) out.push({ vertical, a: k.a, b: k.d / (n * pas), part: k.s / n });
  }
  return out;
}
/** Efface, dans les seules couches « voie ferrée » et « cours d'eau », ce qui se confond avec le quadrillage. Une vraie rivière qui le croise n'y perd que quelques mailles, raccordées ensuite. */
export function effacerGrille(g: Grid, Q: Droite[]): void {
  const { w, h, k } = g, r = Math.ceil(3 / k), eau = g.surf[1];
  for (const q of Q) for (let j = 0; j < (q.vertical ? h : w); j++) { const c = Math.round((q.a + q.b * j * k) / k), M = q.vertical ? w : h, i = (t: number) => q.vertical ? j * w + t : t * w + j;
    const loin = [c - r - 3, c + r + 3].filter(t => t >= 0 && t < M), seche = loin.every(t => eau[i(t)] < .5); for (let t = Math.max(0, c - r); t <= Math.min(M - 1, c + r); t++) { g.line[3][i(t)] = 0; if (seche) { g.line[4][i(t)] = 0; eau[i(t)] = Math.min(eau[i(t)], .2); } } }
}
/** Luminance de la carte, conservée pour relire un tracé au pixel près. */
export function luminance({ width: W, height: H, data }: Img): Uint8Array { const o = new Uint8Array(W * H); for (let i = 0; i < o.length; i++) o[i] = .3 * data[i * 4] + .59 * data[i * 4 + 1] + .11 * data[i * 4 + 2]; return o; }
/** Irrégularité de la largeur du trait (écart type sur moyenne). Les barbules d'une voie ferrée la font varier ; un chemin noir garde une largeur constante. Null si le trait n'est pas mesurable. */
export function barbules(lum: Uint8Array, W: number, H: number, l: Pt[]): number | null {
  const L: number[] = []; for (let s = 1; s < l.length; s++) { const [x0, y0] = l[s - 1], [x1, y1] = l[s], d = Math.hypot(x1 - x0, y1 - y0) || 1, tx = (x1 - x0) / d, ty = (y1 - y0) / d;
    for (let e = 0; e < d; e++) { const v: number[] = []; for (let o = -10; o <= 10; o++) { const X = Math.trunc(x0 + tx * e - ty * o), Y = Math.trunc(y0 + ty * e + tx * o); if (X < 0 || Y < 0 || X >= W || Y >= H) break; v.push(lum[Y * W + X]); } if (v.length < 21) continue;
      let c = 5; for (let i = 6; i < 16; i++) if (v[i] < v[c]) c = i; const th = v.slice().sort((a, b) => a - b)[10] - 45; if (v[c] > th) continue; let a = c, b = c; while (a > 0 && v[a - 1] < th) a--; while (b < 20 && v[b + 1] < th) b++; L.push(b - a + 1); } }
  if (L.length < 30) return null; const m = L.reduce((s, v) => s + v, 0) / L.length; return Math.sqrt(L.reduce((s, v) => s + (v - m) ** 2, 0) / L.length) / m;
}
/** Sous cette taille, les figurés n'ont plus assez de pixels pour être distingués avec sûreté : l'outil s'abstient plus souvent. */
export const PETIT = 1200; export const petit = (W: number, H: number) => Math.max(W, H) < PETIT;
/** Hachures de rocher prises pour du bâti : beaucoup de traits noirs maigres, presque aucun aplat brun ni noir. Réservé aux petites images : sur une grande carte aux bâtiments noirs, la règle effacerait de vrais quartiers. Rend la part du bâti écartée. */
export const ABSTENTION = .5;
export function ecarterRochers(g: Grid, { width: W, data }: Img): number {
  const { w, h, k } = g, n = w * h, T = new Float32Array(n), N = new Float32Array(n), B = new Float32Array(n), S = new Float32Array(n);
  const noir = (x: number, y: number) => { const i = (y * W + x) * 4, r = data[i], b = data[i + 2]; return .3 * r + .59 * data[i + 1] + .11 * b < 90 && r - b < 35; };
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (g.line[5][i] <= .5) continue; for (let v = 0; v < k; v++) for (let u = 0; u < k; u++) { const X = x * k + u, Y = y * k + v, o = (Y * W + X) * 4, r = data[o], b = data[o + 2]; T[i]++; if (r - b > 45 && r - data[o + 1] > 15 && r > 90 && r < 205) B[i]++; if (noir(X, Y)) { N[i]++; let p = true; for (let a = -1; a < 2 && p; a++) for (let c = -1; c < 2; c++) if (!noir(X + c, Y + a)) { p = false; break; } if (p) S[i]++; } } }
  const s = Math.max(w, h) / 25, [t, no, br, so] = [T, N, B, S].map(a => blur(a, w, h, s)); let bati = 0, ote = 0;
  for (let i = 0; i < n; i++) { const u = g.surf[5][i] + g.surf[6][i]; if (u > .5) bati++; if (t[i] > .02 && no[i] > .3 * t[i] && br[i] < .5 * no[i] && so[i] < .2 * no[i]) { if (u > .5) ote++; g.surf[10][i] += u * .85; g.surf[5][i] *= .15; g.surf[6][i] *= .15; g.line[5][i] *= .15; } }
  // si plus de la moitié du « bâti » est de la hachure, le reste ne vaut pas mieux : aucun bâti n'est proposé
  if (bati && ote / bati > ABSTENTION) for (let i = 0; i < n; i++) { g.surf[10][i] += g.surf[5][i] + g.surf[6][i]; g.surf[5][i] = g.surf[6][i] = g.line[5][i] = 0; }
  return bati ? ote / bati : 0;
}
/** Routes, petites images seulement : une route classée a un remplissage clair, jaune ou orangé ; une courbe de niveau ou un sentier balisé n'en a pas, et porte une encre ocre ou magenta. Les deux indices sont exigés : une route blanche du Plan IGN n'a ni l'un ni l'autre et reste.
 *  Mesures sur les deux extraits : remplissage, routes 0,19 à 0,71, courbes et sentiers 0 à 0,11 ; encre, routes 0 à 0,29, courbes et sentiers 0,43 à 0,75. */
export const FOND = .13, ENCRE = .35;
export function ecarterFilets(g: Grid, { width: W, data }: Img): void {
  const { w, h, k } = g, n = w * h, T = new Float32Array(n), F = new Float32Array(n), O = new Float32Array(n);
  for (let i = 0; i < n; i++) if (Math.max(g.line[0][i], g.line[1][i], g.line[2][i]) > .4) { const x = i % w * k, y = Math.floor(i / w) * k; for (let v = 0; v < k; v++) for (let u = 0; u < k; u++) { const o = ((y + v) * W + x + u) * 4, r = data[o], v1 = data[o + 1], b = data[o + 2]; T[i]++; if (r > 170 && (v1 < 150 && r - v1 > 55 && b < 130 || v1 < 130 && b > 120)) O[i]++; if (r > 215 && data[o + 1] > 150 && b < 150 && r - b > 75) F[i]++; } }
  const s = Math.max(w, h) / 25, t = blur(T, w, h, s), f = blur(F, w, h, s), e = blur(O, w, h, s); const E = Uint8Array.from(T, (v, i) => v ? f[i] < FOND * t[i] && e[i] > ENCRE * t[i] ? 2 : 1 : 0);
  // un tronçon douteux qui relie deux tronçons sûrs les prolonge : la route reste continue
  const { C, id } = components(E, w, h), M = new Map(C.map(c => [c.id, c]));
  for (const c of C) if (c.lab === 2) { const v = new Set<number>(); let a = 0, b = 0; for (const i of c.px) { a += F[i]; b += T[i]; const x = i % w, y = (i - x) / w; for (const [X, Y] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (X >= 0 && Y >= 0 && X < w && Y < h) { const o = M.get(id[Y * w + X])!; if (o.lab === 1 && o.px.length > Math.max(w, h) * .2) v.add(o.id); } } if (v.size > 1 && a > b * .08) continue; for (const i of c.px) for (const l of [0, 1, 2]) g.line[l][i] *= .2; }
}
export interface Temoins { grille: number; rochers: number }
/** Applique les témoins à la lecture du réseau de neurones. */
export function controler(g: Grid, img: Img): Temoins { const Q = quadrillage(img); effacerGrille(g, Q); const p = petit(img.width, img.height); if (p) ecarterFilets(g, img); return { grille: Q.length, rochers: p ? ecarterRochers(g, img) : 0 }; }
/** Pourquoi un tracé lu comme voie ferrée n'est pas retenu ; null s'il l'est. L'absence de barbules ne suffit pas sur une grande image bien lue : certaines cartes dessinent la voie ferrée d'un trait lisse (imitation de Boulogne, 0,58 à 0,72 de confiance ; faux rails des vrais extraits, 0,38 à 0,54). */
export function refusRail(l: Pt[], conf: number, o: { lum?: Uint8Array; W: number; H: number }): string | null {
  const c = o.lum ? barbules(o.lum, o.W, o.H, l) : null; if (c !== null && c < .3 && (petit(o.W, o.H) || conf < .55)) return 'trait noir de largeur constante, sans barbules : plutôt un chemin ou une limite qu’une voie ferrée ; à vérifier sur la carte';
  let L = 0; for (let i = 1; i < l.length; i++) L += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
  return petit(o.W, o.H) && (L < Math.max(o.W, o.H) * .25 || conf < .5) ? 'image trop petite pour distinguer une voie ferrée d’un chemin sur un tronçon aussi court ou aussi peu net ; à vérifier sur la carte' : null;
}
