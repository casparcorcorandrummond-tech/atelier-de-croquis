import type { Pt } from '../core/types';
import { chaikin, dist, lineLen, rdp } from '../core/geom';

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
/** Vectorise une partition en conservant la topologie : chaque arc commun est simplifié une seule fois, dans un sens canonique. */
export function vectorize(L: Uint8Array, w: number, h: number, k: number, eps: number, smooth = 2): Region[] {
  const { id, C } = components(L, w, h), V = w + 1;
  const at = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h ? -1 : id[y * w + x];
  const node = (v: number) => { const x = v % V, y = (v - x) / V; if ((x === 0 || x === w) && (y === 0 || y === h)) return true; const a = at(x - 1, y - 1), b = at(x, y - 1), c = at(x - 1, y), d = at(x, y); return new Set([a, b, c, d]).size > 2 || (a === d && b === c && a !== b); };
  const P = (v: number): Pt => [(v % V) * k, Math.floor(v / V) * k];
  const arc = (A: number[]): Pt[] => {
    const e = A.length - 1; const f = A[0] > A[e] || (A[0] === A[e] && A[1] > A[e - 1]); const p = (f ? A.slice().reverse() : A).map(P); let z: Pt[];
    if (A[0] === A[e]) { let j = 0, m = 0; p.forEach((q, i) => { const d = dist(q, p[0]); if (d > m) { m = d; j = i; } }); z = [...rdp(p.slice(0, j + 1), eps).slice(0, -1), ...rdp(p.slice(j), eps)]; } else z = rdp(p, eps);
    z = chaikin(z, smooth); return f ? z.reverse() : z;
  };
  return C.map(c => {
    const E = new Map<number, number[]>(), add = (a: number, b: number) => { const e = E.get(a); e ? e.push(b) : E.set(a, [b]); };
    for (const i of c.px) { const x = i % w, y = (i - x) / w, v = y * V + x; if (at(x, y - 1) !== c.id) add(v, v + 1); if (at(x + 1, y) !== c.id) add(v + 1, v + 1 + V); if (at(x, y + 1) !== c.id) add(v + 1 + V, v + V); if (at(x - 1, y) !== c.id) add(v + V, v); }
    const rings: Pt[][] = [];
    while (E.size) {
      const s = E.keys().next().value as number; let a = s, prev = -1; const R: number[] = [];
      do { R.push(a); const e: number[] = E.get(a)!; let j = 0; if (e.length > 1 && prev >= 0) { const d = a - prev, right = d === 1 ? V : d === V ? -1 : d === -1 ? -V : 1; j = Math.max(0, e.findIndex(b => b - a === right)); } const b = e.splice(j, 1)[0]; if (!e.length) E.delete(a); prev = a; a = b; } while (a !== s && E.has(a));
      const N = R.map((v, i) => node(v) ? i : -1).filter(i => i >= 0); let out: Pt[] = [];
      if (!N.length) { let m = 0; R.forEach((v, i) => { if (v < R[m]) m = i; }); const Q = [...R.slice(m), ...R.slice(0, m), R[m]]; out = arc(Q).slice(0, -1); }
      else N.forEach((i, q) => { const m = N[(q + 1) % N.length], A = m > i ? R.slice(i, m + 1) : [...R.slice(i), ...R.slice(0, m + 1)]; out.push(...arc(A).slice(0, -1)); });
      if (out.length > 2) rings.push(out);
    }
    const A = (r: Pt[]) => { let s = 0; r.forEach((a, i) => { const b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; }); return Math.abs(s); };
    rings.sort((a, b) => A(b) - A(a)); return { lab: c.lab, rings, px: c.px };
  }).filter(r => r.rings.length);
}
/** Amincissement de Zhang-Suen. */
export function thin(m: Uint8Array, w: number, h: number): Uint8Array {
  const a = m.slice(); for (let x = 0; x < w; x++) a[x] = a[(h - 1) * w + x] = 0; for (let y = 0; y < h; y++) a[y * w] = a[y * w + w - 1] = 0;
  let P: number[] = []; for (let i = 0; i < a.length; i++) if (a[i]) P.push(i);
  for (let t = 0; t < 60; t++) { let ch = false; for (const s of [0, 1]) { const D: number[] = []; for (const i of P) { if (!a[i]) continue; const n = [a[i - w], a[i - w + 1], a[i + 1], a[i + w + 1], a[i + w], a[i + w - 1], a[i - 1], a[i - w - 1]]; const B = n[0] + n[1] + n[2] + n[3] + n[4] + n[5] + n[6] + n[7]; if (B < 2 || B > 6) continue; let A = 0; for (let j = 0; j < 8; j++) if (!n[j] && n[(j + 1) & 7]) A++; if (A !== 1) continue; if (s ? (n[0] & n[2] & n[6]) | (n[0] & n[4] & n[6]) : (n[0] & n[2] & n[4]) | (n[2] & n[4] & n[6])) continue; D.push(i); } for (const i of D) a[i] = 0; if (D.length) ch = true; } P = P.filter(i => a[i]); if (!ch) break; }
  return a;
}
export interface Net { lines: Pt[][]; nodes: { p: Pt; deg: number }[] }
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
  return { lines: L.filter(l => lineLen(l) >= opt.min * k).map(l => chaikin(rdp(l, opt.eps * k), 2)), nodes };
}
