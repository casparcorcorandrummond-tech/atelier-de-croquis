/** Analyse spatiale : de la sortie du réseau aux objets géographiques et aux mesures de relations.
 *  Aucune mesure n'est « décorative » : chaque phrase de l'interprétation s'appuie sur un champ de Metrics. */
import type { DocType, Feature, Grid, Mode, Pt, Omission } from '../core/types';
import { blur, components, sieve, thin, traceLines, vectorize, type Comp } from '../recognition/raster';
import { CATN } from './ecartes';
import { dist, innerPoint, lineLen, polyArea, uid } from '../core/geom';

export const Z = { ouvert: 0, eau: 1, foret: 2, lande: 3, vigne: 4, urbain: 5, activites: 6, estran: 7, glacier: 8, prairie: 9, sol_nu: 10, foretPente: 12, ouvertPente: 13, dense: 14, mer: 15 } as const;
export interface Metrics {
  share: Record<string, number>;          // part de la surface par ensemble (0..1)
  steep20: number; steep50: number; reliefKind: 'montagne' | 'contraste' | 'faible';
  urbanOnFlat: number; flatShare: number; urbanNearAxis: number; mapNearAxis: number; urbanNearRiver: number; mapNearRiver: number; urbanNearCoast: number; mapNearCoast: number;
  roadOnFlat: number; forestOnSteep: number; steepForested: number;
  nuclei: number; primacy: number; clarkEvans: number | null; isolated: number;
  forestPatches: number; forestLargest: number; denseShare: number;
  axesAtMain: number; crossings: number; sea: boolean; lake: boolean; estranShare: number; riverMain: boolean; railLen: number; motorwayLen: number; mainRoadLen: number;
  eauVague?: boolean; cutBy: string[]; activityNear: { axis: number; water: number }; nearDist: number;
}
export interface Analysis { features: Feature[]; m: Metrics; nodes: Pt[]; mainPole: Pt | null; warnings: string[]; omissions: Omission[] }
const share = (a: Uint8Array) => { let s = 0; for (const v of a) s += v; return s / a.length; };
/** Distance (cellules) au plus proche pixel du masque : transformée de chanfrein 3-4. */
export function distTo(m: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h).fill(1e6); for (let i = 0; i < d.length; i++) if (m[i]) d[i] = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = d[i]; if (x) v = Math.min(v, d[i - 1] + 1); if (y) { v = Math.min(v, d[i - w] + 1); if (x) v = Math.min(v, d[i - w - 1] + 1.4); if (x < w - 1) v = Math.min(v, d[i - w + 1] + 1.4); } d[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let v = d[i]; if (x < w - 1) v = Math.min(v, d[i + 1] + 1); if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x) v = Math.min(v, d[i + w - 1] + 1.4); if (x < w - 1) v = Math.min(v, d[i + w + 1] + 1.4); } d[i] = v; }
  return d;
}
const cond = (a: Uint8Array, b: (i: number) => boolean) => { let n = 0, s = 0; for (let i = 0; i < a.length; i++) if (a[i]) { n++; if (b(i)) s++; } return n ? s / n : 0; };
const pct = (v: number) => Math.round(v * 100);

/** Seuils réglés sur les territoires de validation, jamais sur le test. */
export const SEUIL = { railBas: .22, eauBas: .25, pente: .6 };
/** Seuil à hystérésis : un tracé faible n'est gardé que s'il prolonge un tracé net, ce qui referme les coupures sans créer d'objet isolé. */
export function hyst(p: Float32Array, w: number, h: number, hi: number, lo: number, D: number): Uint8Array {
  const m = new Uint8Array(p.length); for (let i = 0; i < m.length; i++) m[i] = +(p[i] > lo); if (lo >= hi) return m;
  for (const c of components(m, w, h).C) if (c.lab === 1) { let s = 0; for (const i of c.px) if (p[i] > hi) s++; if (s < Math.max(D / 30, c.px.length * .3)) for (const i of c.px) m[i] = +(p[i] > hi); } return m;
}
export interface Hints { highestSpot?: number | null; seaWord?: boolean; littoral?: boolean | null; mPerPx?: number | null; rail?: (l: Pt[], conf: number) => string | null; sansDense?: boolean }
export function analyse(g: Grid, mode: Mode, doc: DocType, hints: Hints = {}): Analysis {
  const { w, h, k } = g, n = w * h, D = Math.max(w, h), features: Feature[] = [], warnings: string[] = [], omissions: Omission[] = []; const omet = (cat: string, motif: string, n: number) => { if (n) omissions.push({ cat, motif, n }); };
  const det = mode === 'detaille', conc = mode === 'concours', sig = det ? D / 260 : conc ? D / 125 : D / 150;
  // 1. Généralisation : lissage des probabilités (et non des couleurs), puis décision
  const B = g.surf.map((a, c) => blur(a, w, h, conc && c === Z.eau ? D / 210 : sig)); /* l'eau, étroite mais structurante, est moins lissée */ const L = new Uint8Array(n);
  for (let i = 0; i < n; i++) { let b = 0; for (let c = 1; c < B.length; c++) if (B[c][i] > B[b][i]) b = c; L[i] = b; }
  // Photographie : seules les grandes familles sont lues avec assez de sûreté (mesures de validation) ; le reste est regroupé
  const photo = doc === 'photo'; if (photo) for (let i = 0; i < n; i++) { const v = L[i]; L[i] = v === Z.activites ? Z.urbain : v === Z.vigne || v === Z.lande || v === Z.prairie || v === Z.sol_nu || v === Z.glacier ? Z.ouvert : v; }
  // eau : les cours d'eau étroits sont rendus en ligne ; garder ici les plans d'eau réels
  // Garde-fou « glacier » : figuré rare, à très fort coût d'erreur. Trois conditions cumulatives.
  const gl: number[] = []; let gp = 0; for (let i = 0; i < n; i++) if (L[i] === Z.glacier) { gl.push(i); gp += B[8][i]; }
  const hi = hints.highestSpot ?? null, glOk = gl.length > n * .006 && gp / gl.length > .7 && hi !== null && hi >= 2500;
  if (gl.length && !glOk) { for (const i of gl) { let b = 0; for (let c = 1; c < B.length; c++) if (c !== 8 && B[c][i] > B[b][i]) b = c; L[i] = b; } if (gl.length > n * .006) warnings.push('Une surface évoque un glacier ou un névé, mais aucune altitude supérieure à 2 500 m n’a été lue : elle n’est pas représentée. À vérifier sur la carte.'); }
  const steepP = blur(g.line[6], w, h, sig * 1.6), steep2P = blur(g.line[7], w, h, sig * 1.6), steep = new Uint8Array(n), steep2 = new Uint8Array(n);
  const relief = doc !== 'photo'; if (relief) for (let i = 0; i < n; i++) { steep[i] = +(steepP[i] > SEUIL.pente); steep2[i] = +(steep2P[i] > .5); }
  const s20 = share(steep), s50 = share(steep2), kind = s20 > .42 || s50 > .15 ? 'montagne' : s20 > .08 ? 'contraste' : 'faible';
  const mince = photo ? 1.6 : 1;
  // 2. Tamisage : sous le seuil, un objet n'est pas lisible à la main sur une feuille A4
  const f = det ? .0011 : conc ? .006 : .0035; const mn = (l: number) => n * f * mince * (photo && l !== Z.foret && l !== Z.ouvert ? 2 : 1) * (l === Z.urbain ? .45 : l === Z.activites ? .6 : l === Z.eau ? .35 : l === Z.vigne || l === Z.estran ? .7 : 1);
  let S = sieve(L, w, h, mn);
  const urb = new Uint8Array(n), wat = new Uint8Array(n), forest = new Uint8Array(n), act = new Uint8Array(n);
  for (let i = 0; i < n; i++) { urb[i] = +(S[i] === Z.urbain || S[i] === Z.activites); act[i] = +(S[i] === Z.activites); wat[i] = +(S[i] === Z.eau); forest[i] = +(S[i] === Z.foret); }
  // 3. Mer ou plan d'eau ? La mer touche le bord sur une longueur importante ou borde un estran.
  const cc = components(S, w, h); const est = share(S.map(v => +(v === Z.estran))); let sea = false, lake = false, vague = false; const seaIds = new Set<number>();
  for (const c of cc.C) if (c.lab === Z.eau && c.px.length > n * .012) {
    const solid = c.px.length / (c.border || 1); // un fleuve large touche peu le bord et reste étroit
    let inner = 0; const dd = c.px.length; const loc = new Uint8Array(n).fill(1); for (const i of c.px) loc[i] = 0; const dt = distTo(loc, w, h); for (const i of c.px) inner = Math.max(inner, dt[i]);
    const wide = inner > D * .045, isSea = c.border > D * .22 && wide && (est > .002 || !!hints.seaWord || dd > n * .1) || (est > .01 && c.border > D * .12);
    // loin de tout rivage, ou sans aucun indice maritime (estran, nom, position), une vaste étendue d'eau n'est pas appelée « mer »
    const ok = hints.littoral !== false && (hints.littoral === true || !!hints.seaWord || est > .004); if (isSea && !ok && hints.littoral !== false) warnings.push('Vaste étendue d’eau sans indice maritime (estran, nom ou position) : elle est traitée comme un plan d’eau. Si c’est la mer, saisissez le territoire puis relancez.');
    if (isSea && ok) { sea = true; seaIds.add(c.id); } else if (isSea) { lake = true; vague = hints.littoral !== false; } else if (wide && c.border < D * .1 && solid > 3) lake = true;
  }
  if (sea) { // une lagune ou un bras séparés de la mer par le seul estran appartiennent au domaine maritime
    const salt = new Uint8Array(n); for (const c of cc.C) if (seaIds.has(c.id) || c.lab === Z.estran) for (const i of c.px) salt[i] = 1; const ds = distTo(salt, w, h);
    for (const c of cc.C) if (c.lab === Z.eau && !seaIds.has(c.id)) { let t = 0; for (const i of c.px) if (ds[i] < 2.5) t++; if (t > D * .04) seaIds.add(c.id); }
    for (const c of cc.C) if (seaIds.has(c.id)) for (const i of c.px) S[i] = Z.mer; }
  // 4. Croisement relief × occupation du sol, uniquement si le relief différencie réellement l'espace
  const fs = cond(forest, i => !!steep[i]), T = S.slice();
  if (kind !== 'faible' && fs > .12 && fs < .93) for (let i = 0; i < n; i++) if (S[i] === Z.foret && steep[i]) T[i] = Z.foretPente;
  if (kind !== 'faible' && fs >= .93) for (let i = 0; i < n; i++) if (S[i] === Z.foret) T[i] = Z.foretPente;
  if (kind !== 'faible') for (let i = 0; i < n; i++) if ((S[i] === Z.ouvert || S[i] === Z.lande) && steep[i]) T[i] = S[i] === Z.lande ? Z.lande : Z.ouvertPente;
  // densité du bâti
  const bat = blur(g.line[5], w, h, sig * 1.8); let dn = 0, un = 0; for (let i = 0; i < n; i++) if (S[i] === Z.urbain) { un++; if (bat[i] > .45) dn++; }
  const denseShare = un && !hints.sansDense ? dn / un : 0; if (un > n * .03 && denseShare > .1 && denseShare < .9) for (let i = 0; i < n; i++) if (S[i] === Z.urbain && bat[i] > .45) T[i] = Z.dense;
  const fusion: [number, number][] = [];
  // Mode Concours : les ensembles mineurs rejoignent l'ensemble voisin le plus proche par le sens, avant le tracé des limites
  if (conc) {
    const q = (l: number) => { let c = 0; for (const v of T) if (v === l) c++; return c / n; }, to = (a: number, b: number) => { let z = 0; for (let i = 0; i < n; i++) if (T[i] === a) { T[i] = b; z++; } if (z > n * .0012) fusion.push([a, b]); };
    if (q(Z.lande) < .08) to(Z.lande, Z.ouvert); if (q(Z.vigne) < .04) to(Z.vigne, Z.ouvert); if (q(Z.activites) < .015) to(Z.activites, Z.urbain); if (sea && q(Z.estran) < .01) to(Z.estran, Z.mer);
    if (kind !== 'montagne' || q(Z.ouvertPente) < .08) to(Z.ouvertPente, Z.ouvert); if (kind !== 'montagne' && (q(Z.foretPente) < .1 || q(Z.foret) > q(Z.foretPente))) to(Z.foretPente, Z.foret); else if (q(Z.foret) < .02) to(Z.foret, Z.foretPente);
    if (q(Z.dense) < .03 || un < n * .1) to(Z.dense, Z.urbain);
  }
  S = sieve(T, w, h, l => mn(l === Z.dense ? Z.urbain : l === Z.mer ? Z.eau : l));
  // 5. Vectorisation topologique
  const conf = (r: { lab: number; px: number[] }) => { const c = ({ [Z.foretPente]: 2, [Z.ouvertPente]: 0, [Z.dense]: 5, [Z.mer]: 1 } as Record<number, number>)[r.lab] ?? r.lab; let s = 0; for (const i of r.px) s += B[c][i]; return s / r.px.length; };
  const CAT: Record<number, [string, string]> = { 0: ['espace_ouvert', 'fond clair sans figuré de végétation ni bâti'], 1: ['plan_eau', 'aplat bleu bordé d’un trait de rive'], 2: ['foret', 'aplat vert continu de la végétation arborée'], 3: ['lande', 'figuré de landes ou broussailles'], 4: ['vigne', 'semis régulier de figurés de vigne ou de verger'], 5: ['urbain', 'bâti contigu ou rapproché'], 6: ['activites', 'grandes emprises bâties et espaces d’activités'], 7: ['estran', 'figuré d’estran, de vasière ou de marais'], 8: ['glacier', 'courbes bleues et fond blanc en altitude'], 9: ['prairie', 'surface herbacée homogène'], 10: ['sol_nu', 'surface minérale claire'], 12: ['foret_pente', 'aplat vert sur courbes de niveau serrées'], 13: ['versant_ouvert', 'courbes de niveau serrées, sans couvert forestier'], 14: ['urbain_dense', 'bâti serré, îlots presque pleins'], 15: ['mer', 'vaste surface bleue ouverte sur le bord de la carte'] };
  if (doc === 'photo') { CAT[0][1] = 'parcelles cultivées, texture régulière'; CAT[2][1] = 'texture grenue et sombre du couvert arboré'; CAT[5][1] = 'alternance serrée de toits, rues et jardins'; CAT[1][1] = 'surface sombre et lisse'; CAT[15][1] = 'vaste surface sombre et lisse ouverte sur le bord'; }
  for (const r of vectorize(S, w, h, k, det ? .9 : conc ? 2.1 : 1.7, 2)) { const [cat, ev] = CAT[r.lab], c = conf(r), a = r.px.length / n; features.push({ id: uid(), cat, kind: 'zone', rings: r.rings, conf: +c.toFixed(2), method: 'segmentation', status: c < .55 ? 'incertain' : 'observe', evidence: `${ev[0].toUpperCase() + ev.slice(1)} ; ${a < .01 ? 'moins de 1' : pct(a)} % de la carte.`, size: a }); }
  // 6. Réseaux
  for (const [a, b] of fusion) omet(CAT[a][0], `regroupement avec « ${CATN[CAT[b][0]] || CAT[b][0]} », ensemble voisin par le sens`, 1);
  const net = (c: number, th: number, o: { gap: number; min: number; spur: number }, lo = th) => { const p = blur(g.line[c], w, h, .8), m = hyst(p, w, h, th, lo, D); return { ...traceLines(m, w, h, k, { ...o, eps: det ? .8 : 1.4 }), p }; };
  const q = det ? .6 : 1; const mo = net(0, .45, { gap: D / 28, min: D / 9 * q, spur: 14 }), ro = net(1, .5, { gap: D / 32, min: D / 6 * q, spur: 14 }), se = net(2, .5, { gap: D / 40, min: D / 5 * q, spur: 12 }), ra = net(3, .4, { gap: D / 18, min: D / 7 * q, spur: 12 }, SEUIL.railBas);
  const wide = blur(Float32Array.from(S, v => +(v === Z.eau || v === Z.mer || v === Z.estran)), w, h, 1); const riv = (() => { const p = g.line[4].slice(); for (let i = 0; i < n; i++) if (wide[i] > .5) p[i] = 0; const b = blur(p, w, h, .8), m = hyst(b, w, h, .45, SEUIL.eauBas, D); return { ...traceLines(m, w, h, k, { gap: D / 24, min: D / 7 * q, spur: 12, eps: det ? .8 : 1.4 }), p: b }; })();
  if (photo) { mo.lines = []; ra.lines = []; riv.lines = []; se.lines = []; }
  const lconf = (l: Pt[], p: Float32Array) => { let s = 0, c = 0; for (const [x, y] of l) { const X = Math.round(x / k - .5), Y = Math.round(y / k - .5); let b = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const a = X + u, e = Y + v; if (a >= 0 && e >= 0 && a < w && e < h) b = Math.max(b, p[e * w + a]); } s += b; c++; } return s / (c || 1); };
  /** Écarté du croquis mais conservé, masqué, avec le motif : l'étudiant peut le rétablir. */
  const ecarte = (f: Omit<Feature, 'id' | 'hidden'>, motif: string) => { features.push({ ...f, id: uid(), hidden: true, evidence: `${f.evidence} Écarté du croquis : ${motif}.` }); };
  const horsL = (cat: string, L: Pt[][], p: Float32Array, ev: string, motif: string) => { for (const l of L) { const c = lconf(l, p); ecarte({ cat, kind: 'line', rings: [l], conf: +c.toFixed(2), method: 'graphe', status: c < .55 ? 'incertain' : 'observe', evidence: ev + '.', size: lineLen(l) }, motif); } };
  const addL = (cat: string, N: { lines: Pt[][]; courts: Pt[][]; miettes: number; p: Float32Array }, max: number, ev: string) => { horsL(cat, N.courts, N.p, ev, 'tronçon trop court pour ce niveau de simplification'); omet(cat, 'fragments minuscules, plus courts que deux cinquièmes de la longueur minimale', N.miettes); const all = N.lines.map(l => ({ l, L: lineLen(l), c: lconf(l, N.p) })).sort((a, b) => b.L * b.c - a.L * a.c), o = all.slice(0, max); for (const { l, L, c } of all.slice(max)) ecarte({ cat, kind: 'line', rings: [l], conf: +c.toFixed(2), method: 'graphe', status: c < .55 ? 'incertain' : 'observe', evidence: ev + '.', size: L }, 'tracé moins structurant que ceux retenus'); for (const { l, L, c } of o) features.push({ id: uid(), cat, kind: 'line', rings: [l], conf: +c.toFixed(2), method: 'graphe', status: c < .55 ? 'incertain' : 'observe', evidence: `${ev} ; tracé suivi sur ${pct(L / (D * k))} % de la largeur de la carte.`, size: L }); return o; };
  const near = (l: Pt[], ref: Pt[][], d: number) => l.filter(p => ref.some(r => r.some(o => dist(o, p) < d))).length / l.length; const dense = (l: Pt[]) => { const o: Pt[] = []; for (let i = 1; i < l.length; i++) { const m = Math.max(1, Math.ceil(dist(l[i - 1], l[i]) / (k * 4))); for (let j = 0; j < m; j++) o.push([l[i - 1][0] + (l[i][0] - l[i - 1][0]) * j / m, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * j / m]); } return o; };
  if (photo) ro.lines = ro.lines.filter(l => lconf(l, ro.p) > .62);
  // une « autoroute » doit l'emporter nettement sur la route principale le long du tracé ; sinon elle est rétrogradée
  { const keep: Pt[][] = []; for (const l of mo.lines) { const a = lconf(l, mo.p), b = lconf(l, ro.p); if (a >= .6 && a >= b) keep.push(l); else if (!ro.lines.some(r => near(l, [dense(r)], D * k / 90) > .5)) ro.lines.push(l); else horsL('autoroute', [l], mo.p, 'Tracé évoquant une voie rapide', 'indice d’autoroute trop faible ; la route principale au même endroit est retenue'); } mo.lines = keep; }
  addL('autoroute', mo, det ? 14 : conc ? 5 : 7, 'Double trait coloré des voies à chaussées séparées');
  // une route principale parallèle et collée à l'autoroute n'apporte rien au croquis
  const mref = mo.lines.map(dense), colle = (l: Pt[], r: Pt[][]) => near(l, r, D * k / 90) >= .6; horsL('route_principale', ro.lines.filter(l => colle(l, mref)), ro.p, 'Trait coloré des routes de liaison', 'tracé collé à l’autoroute, illisible à cette échelle'); ro.lines = ro.lines.filter(l => !colle(l, mref)); const rref = [...mref, ...ro.lines.map(dense)]; horsL('route_secondaire', se.lines.filter(l => colle(l, rref)), se.p, 'Trait coloré plus fin des routes secondaires', 'tracé collé à un axe plus important'); se.lines = se.lines.filter(l => !colle(l, rref));
  addL('route_principale', ro, det ? 22 : conc ? 6 : 9, 'Trait coloré des routes de liaison');
  if (det || ro.lines.length + mo.lines.length < 3) addL('route_secondaire', se, det ? 22 : conc ? 4 : 7, 'Trait coloré plus fin des routes secondaires'); else { horsL('route_secondaire', se.lines, se.p, 'Trait coloré plus fin des routes secondaires', 'les axes principaux suffisent à la démonstration'); omet('route_secondaire', 'tronçons courts, les axes principaux suffisant à la démonstration', se.courts.length + se.miettes); }
  if (hints.rail) ra.lines = ra.lines.filter(l => { const m = hints.rail!(l, lconf(l, ra.p)); if (m) horsL('voie_ferree', [l], ra.p, 'Trait noir évoquant une voie ferrée', m); return !m; });
  addL('voie_ferree', ra, det ? 9 : 4, 'Trait noir continu à barbules des voies ferrées'); addL('cours_eau', riv, det ? 18 : conc ? 5 : 6, 'Trait bleu du réseau hydrographique');
  { const P1 = components(L, w, h), ref: Record<number, number[]> = { 1: [1, 15], 2: [2, 12], 3: [3], 4: [4], 5: [5, 6, 14], 6: [6], 7: [7] }; const per = P1.C.filter(c => ref[c.lab]).filter(c => { let s = 0; for (const i of c.px) if (ref[c.lab].includes(S[i])) s++; return s / c.px.length < .3; }), gros = per.filter(c => c.px.length > n * .0012), un = new Uint8Array(n); for (const c of gros) for (const i of c.px) un[i] = c.lab + 1;
    if (gros.length) for (const r of vectorize(un, w, h, k, 1.7, 2)) if (r.lab) { const l = r.lab - 1, q = conf({ lab: l, px: r.px }); ecarte({ cat: CAT[l][0], kind: 'zone', rings: r.rings, conf: +q.toFixed(2), method: 'segmentation', status: q < .55 ? 'incertain' : 'observe', evidence: `${CAT[l][1][0].toUpperCase() + CAT[l][1].slice(1)}.`, size: r.px.length / n }, 'surface trop petite ou trop isolée pour ce niveau de généralisation'); }
    const mini = new Map<number, number>(); for (const c of per) if (c.px.length <= n * .0012) mini.set(c.lab, (mini.get(c.lab) || 0) + 1); for (const [l, q] of mini) omet(CAT[l][0], 'surfaces minuscules, moins de 0,12 % de la carte chacune', q); }
  // 7. Pôles : noyaux bâtis hiérarchisés par leur emprise mesurée
  const cu = components(urb, w, h), nuclei = cu.C.filter(c => c.lab === 1).sort((a, b) => b.px.length - a.px.length); const tot = nuclei.reduce((s, c) => s + c.px.length, 0) || 1;
  const center = (c: Comp): Pt => { let b = c.px[0], v = -1; const bb = blur(Float32Array.from(urb, (u, i) => u && cu.id[i] === c.id ? .2 + bat[i] : 0), w, h, D / 45); for (const i of c.px) { const x = i % w, y = (i - x) / w, e = Math.min(x, y, w - 1 - x, h - 1 - y) / D, q = bb[i] * (e < .025 ? .02 : 1); if (q > v) { v = q; b = i; } } return [(b % w + .5) * k, (Math.floor(b / w) + .5) * k]; };
  const nP = det ? 14 : conc ? 5 : 7, poles = nuclei.filter(c => c.px.length > n * .0012).map(c => ({ c, p: center(c) })).filter(({ p }) => Math.min(p[0], p[1], w * k - p[0], h * k - p[1]) > D * k * .02); const mainPole = poles[0]?.p ?? null;
  // hameaux et bâti isolé hors tissu urbain
  const ib = new Uint8Array(n); const near5 = distTo(urb, w, h); for (let i = 0; i < n; i++) ib[i] = +(g.line[5][i] > .5 && near5[i] > D / 120); const iso = components(ib, w, h).C.filter(c => c.lab === 1 && c.px.length >= 2).length;
  poles.forEach(({ c, p }, i) => (i < nP ? (f: Omit<Feature, 'id' | 'hidden'>) => { features.push({ ...f, id: uid() }); } : (f: Omit<Feature, 'id' | 'hidden'>) => ecarte(f, 'noyau plus petit que ceux retenus'))({ cat: i === 0 && c.px.length / tot > .3 ? 'pole_majeur' : c.px.length > n * .006 ? 'pole_secondaire' : 'noyau', kind: 'point', rings: [[p]], conf: +Math.min(.95, conf({ lab: 5, px: c.px }) + .1).toFixed(2), method: 'calcul', status: 'observe', evidence: `Cœur du noyau bâti de rang ${i + 1} : ${pct(c.px.length / tot)} % de l’emprise bâtie visible.`, size: c.px.length / n }));
  // 8. Relations spatiales
  const drawN = (ls: Pt[][]) => { const m = new Uint8Array(n); for (const l of ls) for (const [x, y] of dense(l)) { const X = Math.min(w - 1, Math.max(0, Math.round(x / k))), Y = Math.min(h - 1, Math.max(0, Math.round(y / k))); m[Y * w + X] = 1; } return m; };
  const major = [...mo.lines, ...ro.lines, ...(ro.lines.length + mo.lines.length < 3 ? se.lines : [])], axM = drawN(major), nd = hints.mPerPx ? Math.max(4, 500 / (hints.mPerPx * k)) : D / 22;
  const dA = distTo(axM, w, h); const rvM = drawN(riv.lines); for (let i = 0; i < n; i++) if (S[i] === Z.eau) rvM[i] = 1; const hasR = rvM.some(v => v > 0), dR = distTo(rvM, w, h); const cM = Uint8Array.from(S, v => +(v === Z.mer || v === Z.estran)), dC = distTo(cM, w, h);
  const land = Uint8Array.from(S, v => +(v !== Z.mer && v !== Z.eau && v !== Z.estran)); const hasA = major.length > 0;
  const sh = (l: number[]) => share(Uint8Array.from(S, v => +l.includes(v)));
  // convergence des axes sur le pôle principal : tracés majeurs coupant un anneau autour du pôle
  let axes = 0; if (mainPole) { const R = D * k * .11; for (const l of major) { const d = dense(l); let ins = false, c = 0; d.forEach((p, i) => { const a = dist(p, mainPole) < R; if (i && a !== ins) c++; ins = a; }); axes += c; } }
  // franchissements : route majeure traversant l'eau large
  let cross = 0; const xp: Pt[] = []; const wet = (x: number, y: number) => { const X = Math.floor(x / k), Y = Math.floor(y / k); return X >= 0 && Y >= 0 && X < w && Y < h && (g.surf[1][Y * w + X] > .4 || S[Y * w + X] === Z.eau) && S[Y * w + X] !== Z.mer; };
  // un pont a de l'eau de part et d'autre ; une route de quai n'en a que d'un côté
  for (const l of [...major, ...ra.lines]) { const d = dense(l); let run: number[] = []; const end = () => { if (run.length && run[0] > 0 && run[run.length - 1] < d.length - 1 && run.length < D / 14) { const i = run[run.length >> 1], a = d[Math.max(0, i - 2)], b = d[Math.min(d.length - 1, i + 2)], q = dist(a, b) || 1, nx = -(b[1] - a[1]) / q, ny = (b[0] - a[0]) / q, p = d[i]; const both = [.012, .02].every(o => wet(p[0] + nx * D * k * o, p[1] + ny * D * k * o) && wet(p[0] - nx * D * k * o, p[1] - ny * D * k * o)); if (both && !xp.some(o => dist(o, p) < D * k / 30)) { cross++; xp.push(p); } } run = []; }; d.forEach((p, i) => { if (wet(p[0], p[1])) run.push(i); else end(); }); end(); }
  xp.forEach((p, i) => (i < (det ? 10 : 5) ? (f: Omit<Feature, 'id' | 'hidden'>) => { features.push({ ...f, id: uid() }); } : (f: Omit<Feature, 'id' | 'hidden'>) => ecarte(f, 'franchissements déjà nombreux'))({ cat: 'franchissement', kind: 'point', rings: [[p]], conf: .6, method: 'calcul', status: 'interprete', evidence: 'Intersection calculée entre un axe de circulation et une surface en eau : pont probable, à vérifier sur la carte.' }));
  // carrefours : nœuds de degré ≥ 3 du réseau majeur
  const nodes = [...mo.nodes, ...ro.nodes].filter(o => o.deg > 2).map(o => o.p);
  // coupures : un axe ou un cours d'eau dont les deux rives sont bâties
  const cutBy: string[] = []; const test = (ls: Pt[][], name: string) => { let c = 0, t = 0; const o = D / 40; for (const l of ls) { const d = dense(l); for (let i = 1; i < d.length; i += 2) { const a = Math.atan2(d[i][1] - d[i - 1][1], d[i][0] - d[i - 1][0]) + Math.PI / 2; const v = [1, -1].map(s => { const X = Math.round(d[i][0] / k + Math.cos(a) * o * s), Y = Math.round(d[i][1] / k + Math.sin(a) * o * s); return X >= 0 && Y >= 0 && X < w && Y < h && !!urb[Y * w + X]; }); t++; if (v[0] && v[1]) c++; } } if (t && c / t > .35 && t > D / 25) cutBy.push(name); }; test(mo.lines, 'autoroute'); test(ra.lines, 'voie ferrée');
  // indice de Clark-Evans sur les noyaux
  const pts = nuclei.filter(c => c.px.length > n * .0006).map(c => { let x = 0, y = 0; for (const i of c.px) { x += i % w; y += Math.floor(i / w); } return [x / c.px.length, y / c.px.length] as Pt; }); let ce: number | null = null; if (pts.length >= 6) { const la = share(land) * n; ce = +(pts.reduce((s, a) => s + Math.min(...pts.filter(b => b !== a).map(b => dist(a, b))), 0) / pts.length / (.5 / Math.sqrt(pts.length / la))).toFixed(2); }
  const fc = cc.C.filter(c => c.lab === Z.foret), ft = fc.reduce((s, c) => s + c.px.length, 0) || 1; const flat = Uint8Array.from(steep, v => 1 - v);
  // rupture de pente : contact versant raide / terrain plat bordé de bâti
  if (kind !== 'faible' && relief) { const e = new Uint8Array(n); const big = sieve(steep, w, h, () => n * .012), du = distTo(urb, w, h); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (big[i] && (!big[i - 1] || !big[i + 1] || !big[i - w] || !big[i + w]) && du[i] < D / 28 && !wat[i]) e[i] = 1; } const t = traceLines(blur(Float32Array.from(e), w, h, 1).map(v => +(v > .12)) as any, w, h, k, { gap: D / 20, min: D / 7, spur: 12, eps: 2 }); t.lines.sort((a, b) => lineLen(b) - lineLen(a)).forEach((l, i) => (i < (det ? 8 : 5) ? (f: Omit<Feature, 'id' | 'hidden'>) => { features.push({ ...f, id: uid() }); } : (f: Omit<Feature, 'id' | 'hidden'>) => ecarte(f, 'limite plus courte que celles retenues'))({ cat: 'rupture_pente', kind: 'line', rings: [l], conf: .65, method: 'calcul', status: 'interprete', evidence: 'Limite calculée entre les pentes marquées et les terrains moins inclinés, au contact immédiat du bâti.', size: lineLen(l) })); }
  if (sea) { // trait de côte : contact terre / mer-estran
    const e = new Uint8Array(n), sm = Uint8Array.from(S, v => +(v === Z.mer || v === Z.estran)); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (sm[i] && (!sm[i - 1] || !sm[i + 1] || !sm[i - w] || !sm[i + w])) e[i] = 1; } traceLines(blur(Float32Array.from(e), w, h, 1).map(v => +(v > .1)) as any, w, h, k, { gap: 4, min: D / 12, spur: 8, eps: det ? .8 : 1.5 }).lines.forEach(l => features.push({ id: uid(), cat: 'trait_cote', kind: 'line', rings: [l], conf: .8, method: 'calcul', status: 'observe', evidence: 'Contact entre la mer ou l’estran et la terre.', size: lineLen(l) })); }
  const len = (l: Pt[][]) => l.reduce((s, a) => s + lineLen(a), 0) / (D * k); const axOnFlat = cond(axM, i => !!flat[i]);
  const m: Metrics = {
    share: { ouvert: sh([0, 13]), eau: sh([1]), mer: sh([15]), foret: sh([2, 12]), lande: sh([3]), vigne: sh([4]), urbain: sh([5, 14]), activites: sh([6]), estran: sh([7]), glacier: sh([8]), prairie: sh([9]), sol_nu: sh([10]) }, steep20: s20, steep50: s50, reliefKind: kind,
    urbanOnFlat: cond(urb, i => !!flat[i]), flatShare: cond(land, i => !!flat[i]), urbanNearAxis: hasA ? cond(urb, i => dA[i] < nd) : 0, mapNearAxis: hasA ? cond(land, i => dA[i] < nd) : 1, urbanNearRiver: hasR ? cond(urb, i => dR[i] < nd) : 0, mapNearRiver: hasR ? cond(land, i => dR[i] < nd) : 1, urbanNearCoast: sea ? cond(urb, i => dC[i] < nd * 1.5) : 0, mapNearCoast: sea ? cond(land, i => dC[i] < nd * 1.5) : 1,
    roadOnFlat: axOnFlat, forestOnSteep: fs, steepForested: cond(steep, i => !!forest[i]), nuclei: pts.length, primacy: nuclei[0] ? nuclei[0].px.length / tot : 0, clarkEvans: ce, isolated: iso,
    forestPatches: fc.length, forestLargest: Math.max(0, ...fc.map(c => c.px.length)) / ft, denseShare, axesAtMain: axes, crossings: cross, sea, lake, estranShare: est, riverMain: riv.lines.some(l => lineLen(l) > D * k * .45) || sh([1]) > .012, railLen: len(ra.lines), motorwayLen: len(mo.lines), mainRoadLen: len(ro.lines), cutBy,
    activityNear: { axis: hasA ? cond(act, i => dA[i] < nd) : 0, water: cond(act, i => Math.min(dR[i], dC[i]) < nd) }, nearDist: nd * k, eauVague: vague,
  };
  return { features, m, nodes, mainPole, warnings, omissions };
}
export { innerPoint, polyArea, thin };
