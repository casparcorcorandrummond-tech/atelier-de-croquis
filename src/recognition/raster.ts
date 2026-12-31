import type { Pt } from '../core/types';
import { dist, fair, lineDist, lineLen, rdp, resample, segDist } from '../core/geom';

/** Flou gaussien approché par trois flous de boîte ; bords renormalisés. */
export function blur(a: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const r = Math.max(0, Math.round(sigma * 0.94)); if (!r) return a.slice();
  let s = a.slice(), t = new Float32Array(a.length);
  for (let n = 0; n < 3; n++) {
    for (let y = 0; y < h; y++) { let q = 0, c = 0; const o = y * w; for (let x = -r; x < w; x++) { if (x + r < w) { q += s[o + x + r]; c++; } if (x - r - 1 >= 0) { q -= s[o + x - r - 1]; c--; } if (x >= 0) t[o + x] = q / c; } }
    for (let x = 0; x < w; x++) { let q = 0, c = 0; for (let y = -r; y < h; y++) { if (y + r < h) { q += t[(y + r) * w + x]; c++; } if (y - r - 1 >= 0) { q -= t[(y - r - 1) * w + x]; c--; } if (y >= 0) s[y * w + x] = q / c; } }
  }
  return s;
}
export interface Comp { id: number; lab: number; px: number[]; border: number }
export function components(L: Uint8Array, w: number, h: number): { id: Int32Array; C: Comp[] } {
  const n = w * h, id = new Int32Array(n).fill(-1), C: Comp[] = [];
  for (let s = 0; s < n; s++) if (id[s] < 0) {
    const px = [s], k = C.length, l = L[s]; id[s] = k; let b = 0;
    for (let a = 0; a < px.length; a++) { const i = px[a], x = i % w, y = (i - x) / w; if (!x || !y || x === w - 1 || y === h - 1) b++;
      if (x && id[i - 1] < 0 && L[i - 1] === l) { id[i - 1] = k; px.push(i - 1); } if (x < w - 1 && id[i + 1] < 0 && L[i + 1] === l) { id[i + 1] = k; px.push(i + 1); }
      if (y && id[i - w] < 0 && L[i - w] === l) { id[i - w] = k; px.push(i - w); } if (y < h - 1 && id[i + w] < 0 && L[i + w] === l) { id[i + w] = k; px.push(i + w); } }
    C.push({ id: k, lab: l, px, border: b });
  }
  return { id, C };
}
/** Supprime les plages plus petites que min(classe), en les fondant dans la plage voisine majoritaire. */
export function sieve(L: Uint8Array, w: number, h: number, min: (lab: number) => number): Uint8Array {
  L = L.slice();
  for (let t = 0; t < 5; t++) {
    const { id, C } = components(L, w, h); let ch = false;
    for (const c of C.slice().sort((a, b) => a.px.length - b.px.length)) {
      if (c.px.length >= min(c.lab)) continue; const v = new Map<number, number>();
      for (const i of c.px) { const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && id[j] !== c.id) v.set(L[j], (v.get(L[j]) || 0) + 1); }
      let b = -1, bn = 0; for (const [k, n] of v) if (n > bn) { bn = n; b = k; } if (b >= 0 && b !== c.lab) { for (const i of c.px) L[i] = b; ch = true; }
    }
    if (!ch) break;
  }
  return L;
}
export interface Region { lab: number; rings: Pt[][]; px: number[] }
/** Écart maximal toléré entre un contour dessiné et la limite détectée : 0,35 % de la largeur de la carte. */
export const MAX_SHIFT = .0035;
/** Arcs dont un segment en croise un autre (recherche par cases). */
function crossings(A: Pt[][], cell: number): Set<number> {
  const H = new Map<string, [number, number][]>(), bad = new Set<number>(), side = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), eq = (a: Pt, b: Pt) => a[0] === b[0] && a[1] === b[1];
  A.forEach((l, n) => { for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], x1 = Math.floor(Math.max(a[0], b[0]) / cell), y1 = Math.floor(Math.max(a[1], b[1]) / cell);
    for (let x = Math.floor(Math.min(a[0], b[0]) / cell); x <= x1; x++) for (let y = Math.floor(Math.min(a[1], b[1]) / cell); y <= y1; y++) { const k = x + ',' + y, o = H.get(k); if (!o) { H.set(k, [[n, i]]); continue; }
      for (const [m, j] of o) { const c = A[m][j - 1], d = A[m][j]; if (eq(a, c) || eq(a, d) || eq(b, c) || eq(b, d)) continue; if (side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0 && Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b)) < cell) { bad.add(m); bad.add(n); } } o.push([n, i]); } } });
  return bad;
}
/** Vectorise une partition en conservant la topologie : chaque arc commun est lissé une seule fois, dans un sens canonique.
 *  Le lissage suit l'arc (moyenne gaussienne de ses milieux d'arêtes) : il efface l'escalier de la grille sans déplacer la limite
 *  de plus de MAX_SHIFT. Si deux arcs lissés se croisent, ils sont repris avec un lissage plus faible, jusqu'au tracé brut. */
export function vectorize(L: Uint8Array, w: number, h: number, k: number, eps: number, smooth = 2): Region[] {
  const { id, C } = components(L, w, h), V = w + 1;
  const at = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h ? -1 : id[y * w + x];
  const node = (v: number) => { const x = v % V, y = (v - x) / V; if ((x === 0 || x === w) && (y === 0 || y === h)) return true; const a = at(x - 1, y - 1), b = at(x, y - 1), c = at(x - 1, y), d = at(x, y); return new Set([a, b, c, d]).size > 2 || (a === d && b === c && a !== b); };
  const P = (v: number): Pt => [(v % V) * k, Math.floor(v / V) * k], key = new Map<string, number>(), raw: number[][] = [];
  const arc = (A: number[]): [number, boolean] => { const e = A.length - 1, f = A[0] > A[e] || (A[0] === A[e] && A[1] > A[e - 1]), q = f ? A.slice().reverse() : A, n = q[0] + '_' + q[1]; let j = key.get(n); if (j === undefined) { j = raw.length; key.set(n, j); raw.push(q); } return [j, f]; };
  const R0 = C.map(c => {
    const E = new Map<number, number[]>(), add = (a: number, b: number) => { const e = E.get(a); e ? e.push(b) : E.set(a, [b]); };
    for (const i of c.px) { const x = i % w, y = (i - x) / w, v = y * V + x; if (at(x, y - 1) !== c.id) add(v, v + 1); if (at(x + 1, y) !== c.id) add(v + 1, v + 1 + V); if (at(x, y + 1) !== c.id) add(v + 1 + V, v + V); if (at(x - 1, y) !== c.id) add(v + V, v); }
    const rings: [number, boolean][][] = [];
    while (E.size) {
      const s = E.keys().next().value as number; let a = s, prev = -1; const R: number[] = [];
      do { R.push(a); const e: number[] = E.get(a)!; let j = 0; if (e.length > 1 && prev >= 0) { const d = a - prev, right = d === 1 ? V : d === V ? -1 : d === -1 ? -V : 1; j = Math.max(0, e.findIndex(b => b - a === right)); } const b = e.splice(j, 1)[0]; if (!e.length) E.delete(a); prev = a; a = b; } while (a !== s && E.has(a));
      const N = R.map((v, i) => node(v) ? i : -1).filter(i => i >= 0);
      if (!N.length) { let m = 0; R.forEach((v, i) => { if (v < R[m]) m = i; }); rings.push([arc([...R.slice(m), ...R.slice(0, m), R[m]])]); }
      else rings.push(N.map((i, q) => { const m = N[(q + 1) % N.length]; return arc(m > i ? R.slice(i, m + 1) : [...R.slice(i), ...R.slice(0, m + 1)]); }));
    }
    return { lab: c.lab, px: c.px, rings };
  });
  const free = (q: number[]) => q[0] === q[q.length - 1] && !node(q[0]), X = w * k, Y = h * k, sig = 3.9 * smooth * eps / k, max = Math.max(w, h) * MAX_SHIFT * k;
  const draw = (q: number[], f: number): Pt[] => {
    const p = q.map(P), cl = free(q), e = f ? k * .1 : 0; let m = p;
    if (f) { const mid = p.slice(1).map((b, i): Pt => [(p[i][0] + b[0]) / 2, (p[i][1] + b[1]) / 2]); if (cl) { m = fair(mid, sig * f, max, true); m.push(m[0]); } else m = fair([p[0], ...mid, p[p.length - 1]], sig * f, max); m = m.map(a => [Math.min(X, Math.max(0, a[0])), Math.min(Y, Math.max(0, a[1]))]); }
    if (smooth) { if (!f) return m; } else if (!eps) return m; const t = smooth ? e : eps;
    if (q[0] === q[q.length - 1]) { let j = 0, b = 0; m.forEach((a, i) => { const d = dist(a, m[0]); if (d > b) { b = d; j = i; } }); return [...rdp(m.slice(0, j + 1), t).slice(0, -1), ...rdp(m.slice(j), t)]; } return rdp(m, t);
  };
  const F = [1, .6, .3, 0], lv = raw.map(() => 0), A = raw.map(q => draw(q, smooth ? 1 : 0)); if (smooth) for (let t = 0; t < 12; t++) { const bad = [...crossings(A, 3 * k)].filter(i => lv[i] < 3); if (!bad.length) break; for (const i of bad) A[i] = draw(raw[i], F[++lv[i]]); }
  const area = (r: Pt[]) => { let s = 0; r.forEach((a, i) => { const b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; }); return Math.abs(s); };
  return R0.map(c => ({ lab: c.lab, px: c.px, rings: c.rings.map(r => r.flatMap(([j, f]) => (f ? A[j].slice().reverse() : A[j]).slice(0, -1))).filter(r => r.length > 2).sort((a, b) => area(b) - area(a)) })).filter(r => r.rings.length);
}
/** Amincissement de Zhang-Suen. */
export function thin(m: Uint8Array, w: number, h: number): Uint8Array {
  const a = m.slice(); for (let x = 0; x < w; x++) a[x] = a[(h - 1) * w + x] = 0; for (let y = 0; y < h; y++) a[y * w] = a[y * w + w - 1] = 0;
  let P: number[] = []; for (let i = 0; i < a.length; i++) if (a[i]) P.push(i);
  for (let t = 0; t < 60; t++) { let ch = false; for (const s of [0, 1]) { const D: number[] = []; for (const i of P) { if (!a[i]) continue; const n = [a[i - w], a[i - w + 1], a[i + 1], a[i + w + 1], a[i + w], a[i + w - 1], a[i - 1], a[i - w - 1]]; const B = n[0] + n[1] + n[2] + n[3] + n[4] + n[5] + n[6] + n[7]; if (B < 2 || B > 6) continue; let A = 0; for (let j = 0; j < 8; j++) if (!n[j] && n[(j + 1) & 7]) A++; if (A !== 1) continue; if (s ? (n[0] & n[2] & n[6]) | (n[0] & n[4] & n[6]) : (n[0] & n[2] & n[4]) | (n[2] & n[4] & n[6])) continue; D.push(i); } for (const i of D) a[i] = 0; if (D.length) ch = true; } P = P.filter(i => a[i]); if (!ch) break; }
  return a;
}
/** courts : tronçons nets mais sous la longueur minimale ; miettes : nombre de fragments plus petits encore. */
export interface Net { lines: Pt[][]; courts: Pt[][]; miettes: number; nodes: { p: Pt; deg: number }[] }
/** Squelette -> graphe -> tracés continus. gap : distance maximale de raccord (cellules) ; min : longueur minimale. */
export function traceLines(mask: Uint8Array, w: number, h: number, k: number, opt: { gap: number; min: number; spur: number; eps: number }): Net {
  const a = thin(mask, w, h), nb = (i: number) => { const x = i % w, o: number[] = []; for (const d of [-w, 1, w, -1, -w - 1, -w + 1, w - 1, w + 1]) { const j = i + d; if (j < 0 || j >= a.length || !a[j] || Math.abs(j % w - x) > 1) continue; o.push(j); } return o; };
  // voisins sans raccourcis diagonaux redondants
  const NB = (i: number) => { const n = nb(i), s = new Set(n); return n.filter(j => { const dx = j % w - i % w, dy = Math.floor(j / w) - Math.floor(i / w); return !(dx && dy && (s.has(i + dx) || s.has(i + dy * w))); }); };
  const deg = new Map<number, number[]>(); for (let i = 0; i < a.length; i++) if (a[i]) deg.set(i, NB(i));
  const used = new Set<string>(); let E: { p: number[] }[] = []; const isN = (i: number) => deg.get(i)!.length !== 2;
  const walk = (s: number, n: number) => { const p = [s, n]; used.add(s + '_' + n); used.add(n + '_' + s); let prev = s, c = n; while (!isN(c) && c !== s) { const q = deg.get(c)!.find(j => j !== prev); if (q === undefined || used.has(c + '_' + q)) break; used.add(c + '_' + q); used.add(q + '_' + c); p.push(q); prev = c; c = q; } return { p }; };
  for (const [i, n] of deg) if (n.length !== 2) for (const j of n) if (!used.has(i + '_' + j)) E.push(walk(i, j));
  for (const [i, n] of deg) if (n.length === 2) for (const j of n) if (!used.has(i + '_' + j)) E.push(walk(i, j));
  const cnt = () => { const m = new Map<number, number>(); for (const e of E) for (const q of [e.p[0], e.p[e.p.length - 1]]) m.set(q, (m.get(q) || 0) + 1); return m; };
  for (let t = 0; t < 2; t++) { const m = cnt(); E = E.filter(e => { const A = m.get(e.p[0])!, B = m.get(e.p[e.p.length - 1])!; return !((A === 1) !== (B === 1) && e.p.length < opt.spur); }); }
  const pt = (i: number): Pt => [(i % w + .5) * k, (Math.floor(i / w) + .5) * k]; let L: Pt[][] = E.map(e => e.p.map(pt)).filter(p => p.length > 1);
  const m = cnt(), nodes = [...m].filter(([, n]) => n > 2).map(([i, n]) => ({ p: pt(i), deg: n }));
  // fusion par continuité d'angle aux nœuds puis raccord des lacunes (toponymes qui masquent la ligne)
  const dir = (l: Pt[], end: boolean) => { const n = l.length, q = Math.min(n - 1, 9), A = end ? l[n - 1] : l[0], B = end ? l[n - 1 - q] : l[q], d = dist(A, B) || 1; return [(A[0] - B[0]) / d, (A[1] - B[1]) / d]; };
  for (const g of [1.6 * k, opt.gap * k]) for (let go = true; go;) {
    go = false; let best: { s: number; i: number; j: number; a: boolean; b: boolean } | null = null;
    for (let i = 0; i < L.length; i++) for (const ea of [false, true]) { const A = ea ? L[i][L[i].length - 1] : L[i][0], da = dir(L[i], ea); for (let j = i + 1; j < L.length; j++) for (const eb of [false, true]) { const B = eb ? L[j][L[j].length - 1] : L[j][0], d = dist(A, B); if (d > g) continue; const db = dir(L[j], eb), c = -(da[0] * db[0] + da[1] * db[1]); if (c < (d > 1.6 * k ? .75 : .35)) continue; if (d > 1.6 * k && ((B[0] - A[0]) * da[0] + (B[1] - A[1]) * da[1]) / d < .7) continue; const s = c - d / g * .3; if (!best || s > best.s) best = { s, i, j, a: ea, b: eb }; } }
    if (best) { const x = best.a ? L[best.i] : L[best.i].slice().reverse(), y = best.b ? L[best.j].slice().reverse() : L[best.j]; L[best.i] = [...x, ...y]; L.splice(best.j, 1); go = true; }
    if (L.length > 900) { L.sort((a, b) => b.length - a.length); L.length = 900; }
  }
  const P = L.map(l => ({ l, n: lineLen(l) / k })); return { lines: fairLines(P.filter(x => x.n >= opt.min).map(x => x.l), w, h, k, opt.eps), courts: P.filter(x => x.n < opt.min && x.n >= opt.min * .4).map(x => rdp(x.l, .5 * k)).filter(l => l.length > 1), miettes: P.filter(x => x.n < opt.min * .4 && x.n > 3).length, nodes };
}
/** Mise au net d'un réseau : crochets terminaux retirés, ondulations de la grille lissées, extrémités conduites jusqu'au cadre ou à la ligne rejointe. */
export function fairLines(L: Pt[][], w: number, h: number, k: number, eps: number): Pt[][] {
  const D = Math.max(w, h), W = w * k, H = h * k, hook = Math.round(D * .03), rim = 6 * k, edge = (p: Pt) => Math.min(p[0], p[1], W - p[0], H - p[1]); const S = L.map(l => resample(l, k)), touch = (p: Pt, i: number) => S.some((o, j) => j !== i && lineDist(p, o) < 2.5 * k);
  const ends = S.map((l, i) => [touch(l[0], i), touch(l[l.length - 1], i)]);
  const trim = (l: Pt[]) => { if (l.length < hook * 3 || edge(l[0]) < rim) return l; const v = (a: Pt, b: Pt) => { const d = dist(a, b) || 1; return [(a[0] - b[0]) / d, (a[1] - b[1]) / d]; }, u = v(l[hook], l[hook * 2]); let c = 0; for (let t = 0; t < hook - 4; t++) { const q = v(l[t], l[t + 5]); if (q[0] * u[0] + q[1] * u[1] < .34) c = t + 5; } return l.slice(c); };
  const out = S.map((l, i) => { let q = ends[i][0] ? l : trim(l); if (!ends[i][1]) q = trim(q.slice().reverse()).reverse();
    q = fair(q, 4.5 * eps, D * MAX_SHIFT * k); const ext = (a: Pt[]) => { const p = a[0], d = edge(p); if (d <= 0 || d > rim) return a; const o = a[Math.min(a.length - 1, 8)], n = dist(p, o) || 1, x = (p[0] - o[0]) / n, y = (p[1] - o[1]) / n; const t = Math.min(x < 0 ? p[0] / -x : x > 0 ? (W - p[0]) / x : 1e9, y < 0 ? p[1] / -y : y > 0 ? (H - p[1]) / y : 1e9); return t < rim * 1.8 ? [[p[0] + x * t, p[1] + y * t] as Pt, ...a] : a; };
    return ext(ext(q).reverse()).reverse(); });
  // une ligne qui rejoignait une autre continue de la toucher après lissage
  const near = (p: Pt, l: Pt[]) => l.reduce((b, q) => dist(q, p) < dist(b, p) ? q : b); out.forEach((l, i) => [0, 1].forEach(e => { if (!ends[i][e]) return; const p = e ? l[l.length - 1] : l[0]; let b: Pt | null = null; out.forEach((o, j) => { if (j === i) return; const q = near(p, o); if (!b || dist(q, p) < dist(b, p)) b = q; }); if (b && dist(b, p) > .1 * k && dist(b, p) < 5 * k) e ? l.push(b) : l.unshift(b); }));
  return out.map(l => rdp(l, .1 * k)).filter(l => l.length > 1);
}
