import type { Pt } from './types';
export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lineLen = (p: Pt[]) => { let s = 0; for (let i = 1; i < p.length; i++) s += dist(p[i - 1], p[i]); return s; };
export const ringArea = (r: Pt[]) => { let s = 0; for (let i = 0, n = r.length; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
export const polyArea = (rings: Pt[][]) => rings.length ? Math.max(0, Math.abs(ringArea(rings[0])) - rings.slice(1).reduce((s, r) => s + Math.abs(ringArea(r)), 0)) : 0;
/** Règle pair-impair sur l'ensemble des anneaux. */
export function inPoly(p: Pt, rings: Pt[][]) { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
export function segDist(p: Pt, a: Pt, b: Pt) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
export function lineDist(p: Pt, l: Pt[]) { let m = Infinity; if (l.length === 1) return dist(p, l[0]); for (let i = 1; i < l.length; i++) m = Math.min(m, segDist(p, l[i - 1], l[i])); return m; }
export function rdp(p: Pt[], e: number): Pt[] {
  if (p.length < 3) return p.slice();
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st: [number, number][] = [[0, p.length - 1]];
  while (st.length) { const [a, b] = st.pop()!; let m = 0, j = 0; for (let i = a + 1; i < b; i++) { const d = segDist(p[i], p[a], p[b]); if (d > m) { m = d; j = i; } } if (m > e) { keep[j] = 1; st.push([a, j], [j, b]); } }
  return p.filter((_, i) => keep[i]);
}
/** Lissage de Chaikin, extrémités fixes : deux polygones voisins partagent exactement le même arc. */
export function chaikin(p: Pt[], n = 2): Pt[] {
  for (let t = 0; t < n && p.length > 2; t++) { const o: Pt[] = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; if (i) o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25]); if (i < p.length - 2) o.push([a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(p[p.length - 1]); p = o; }
  return p;
}
/** Rééchantillonne une ligne à pas constant (extrémités conservées). */
export function resample(p: Pt[], step: number): Pt[] {
  const L = lineLen(p), n = Math.max(1, Math.round(L / step)), d = L / n, o: Pt[] = [p[0]]; if (!L) return p.slice(0, 1); let s = 0, t = d;
  for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], q = dist(a, b); while (q && s + q >= t - 1e-9 && o.length < n) { const f = Math.min(1, (t - s) / q); o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); t += d; } s += q; }
  o.push(p[p.length - 1]); return o;
}
/** Lissage gaussien le long du tracé (points régulièrement espacés), sans rétraction : réponse 2g - g².
 *  Extrémités fixes si la ligne est ouverte ; aucun point ne s'écarte de plus de `max` de sa position. */
export function fair(p: Pt[], sigma: number, max: number, closed = false): Pt[] {
  const n = p.length; sigma = Math.min(sigma, n / (closed ? 10 : 6)); if (n < 4 || sigma < .4) return p.slice(); const r = Math.ceil(sigma * 3), W = Array.from({ length: r + 1 }, (_, i) => Math.exp(-i * i / (2 * sigma * sigma))), T = W.reduce((a, b, i) => a + (i ? 2 : 1) * b, 0);
  const G = (q: Pt[]): Pt[] => { const at = (i: number, c: 0 | 1) => closed ? q[((i % n) + n) % n][c] : i < 0 ? 2 * q[0][c] - q[Math.min(n - 1, -i)][c] : i >= n ? 2 * q[n - 1][c] - q[Math.max(0, 2 * n - 2 - i)][c] : q[i][c]; return q.map((_, i) => { let x = W[0] * q[i][0], y = W[0] * q[i][1]; for (let j = 1; j <= r; j++) { x += W[j] * (at(i - j, 0) + at(i + j, 0)); y += W[j] * (at(i - j, 1) + at(i + j, 1)); } return [x / T, y / T] as Pt; }); };
  const s = G(p), e = G(p.map((a, i) => [a[0] - s[i][0], a[1] - s[i][1]] as Pt)); return p.map((a, i) => { if (!closed && (!i || i === n - 1)) return a; const x = s[i][0] + e[i][0] - a[0], y = s[i][1] + e[i][1] - a[1], d = Math.hypot(x, y), f = d > max ? max / d : 1; return [a[0] + x * f, a[1] + y * f]; });
}
/** Limite commune à deux ensembles de zones issues d'une même partition : suites d'arêtes strictement identiques. */
export function sharedBorder(A: Pt[][], B: Pt[][]): Pt[][] {
  const P = (p: Pt) => p[0] + ',' + p[1], K = (a: Pt, b: Pt) => { const x = P(a), y = P(b); return x < y ? x + ';' + y : y + ';' + x; }, S = new Set<string>(), C: Pt[][] = [];
  for (const r of B) r.forEach((a, i) => S.add(K(a, r[(i + 1) % r.length])));
  for (const r of A) { const n = r.length, on = r.map((a, i) => S.has(K(a, r[(i + 1) % n]))), s = on.indexOf(false); if (s < 0) { C.push([...r, r[0]]); continue; } let c: Pt[] = []; for (let j = 1; j <= n; j++) { const i = (s + j) % n; if (on[i]) { if (!c.length) c.push(r[i]); c.push(r[(i + 1) % n]); } else if (c.length) { C.push(c); c = []; } } if (c.length) C.push(c); }
  for (let go = true; go;) { go = false; const E = new Map<string, number>(); for (let i = 0; i < C.length && !go; i++) for (const e of [P(C[i][0]), P(C[i][C[i].length - 1])]) { const j = E.get(e); if (j === undefined) { E.set(e, i); continue; } if (j === i) continue; const a = P(C[j][0]) === e ? C[j].slice().reverse() : C[j], b = P(C[i][0]) === e ? C[i] : C[i].slice().reverse(); C[j] = [...a, ...b.slice(1)]; C.splice(i, 1); go = true; break; } }
  return C;
}
/** Point le plus intérieur d'un polygone (grille grossière puis raffinement). */
export function innerPoint(rings: Pt[][]): { p: Pt; r: number } {
  const o = rings[0]; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of o) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const D = (p: Pt) => { if (!inPoly(p, rings)) return -1; let m = Infinity; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) m = Math.min(m, segDist(p, r[j], r[i])); return m; };
  let best: Pt = o[0], br = -1, s = Math.max(x1 - x0, y1 - y0) / 14 || 1;
  for (let x = x0 + s / 2; x < x1; x += s) for (let y = y0 + s / 2; y < y1; y += s) { const d = D([x, y]); if (d > br) { br = d; best = [x, y]; } }
  for (let t = 0; t < 5; t++) { s /= 2; const c = best; for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) { const q: Pt = [c[0] + dx, c[1] + dy], d = D(q); if (d > br) { br = d; best = q; } } }
  return { p: best, r: Math.max(0, br) };
}
/** Point à une fraction t de la longueur d'une ligne, avec sa direction. */
export function along(l: Pt[], t: number): { p: Pt; a: number } {
  const L = lineLen(l) * t; let s = 0; for (let i = 1; i < l.length; i++) { const d = dist(l[i - 1], l[i]); if (s + d >= L || i === l.length - 1) { const q = d ? Math.min(1, (L - s) / d) : 0; return { p: [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * q, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * q], a: Math.atan2(l[i][1] - l[i - 1][1], l[i][0] - l[i - 1][0]) }; } s += d; }
  return { p: l[0], a: 0 };
}
export const uid = () => Math.random().toString(36).slice(2, 10);
