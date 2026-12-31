import { describe, expect, it } from 'vitest';
import { blur, components, fairLines, MAX_SHIFT, sieve, thin, traceLines, vectorize } from '../../src/recognition/raster';
import { chaikin, inPoly, innerPoint, lineDist, lineLen, polyArea, rdp } from '../../src/core/geom';
import type { Pt } from '../../src/core/types';
const grid = (w: number, h: number, f: (x: number, y: number) => number) => Uint8Array.from({ length: w * h }, (_, i) => f(i % w, Math.floor(i / w)));
describe('vectorisation', () => {
  it('recouvre exactement la surface sans simplification', () => { const w = 60, h = 40, L = grid(w, h, (x, y) => (x - 30) ** 2 + (y - 20) ** 2 < 150 ? 1 : x < 20 ? 2 : 0), R = vectorize(L, w, h, 1, 0, 0); expect(R.reduce((s, r) => s + polyArea(r.rings), 0)).toBeCloseTo(w * h, 5); for (const r of R) expect(polyArea(r.rings)).toBeCloseTo(r.px.length, 5); });
  it('conserve la topologie après lissage : la somme des surfaces reste celle du cadre', () => { const w = 90, h = 70, L = grid(w, h, (x, y) => (Math.sin(x / 9) + Math.cos(y / 7) > .4 ? 1 : 0) + (x > 50 && y > 30 ? 2 : 0)), R = vectorize(L, w, h, 2, 1.7, 2); const s = R.reduce((t, r) => t + polyArea(r.rings), 0); expect(Math.abs(s - w * h * 4) / (w * h * 4)).toBeLessThan(.004); });
  it('sépare deux composantes qui ne se touchent que par un coin', () => { const L = grid(4, 4, (x, y) => (x < 2) === (y < 2) ? 1 : 0); expect(vectorize(L, 4, 4, 1, 0, 0).length).toBe(4); });
  it('garde les trous', () => { const L = grid(20, 20, (x, y) => x > 7 && x < 13 && y > 7 && y < 13 ? 1 : 0), a = vectorize(L, 20, 20, 1, 0, 0).find(r => r.lab === 0)!; expect(a.rings.length).toBe(2); expect(inPoly([10, 10], a.rings)).toBe(false); expect(inPoly([2, 2], a.rings)).toBe(true); });
});
describe('lissage des contours', () => {
  const w = 220, h = 180, k = 2, L = grid(w, h, (x, y) => (Math.sin(x / 17) + Math.cos(y / 13) > .3 ? 1 : 0) + (x + y / 6 > 120 ? 2 : 0)), R = vectorize(L, w, h, k, 1.7, 2), raw = vectorize(L, w, h, k, 0, 0);
  it('chaque arête intérieure appartient exactement à deux zones : ni vide ni recouvrement', () => { const E = new Map<string, number>(), edge = (a: Pt, b: Pt) => [0, w * k].some(v => a[0] === v && b[0] === v) || [0, h * k].some(v => a[1] === v && b[1] === v); for (const r of R) for (const q of r.rings) q.forEach((a, i) => { const b = q[(i + 1) % q.length], K = [String(a), String(b)].sort().join(';'); if (!edge(a, b)) E.set(K, (E.get(K) || 0) + 1); }); expect(E.size).toBeGreaterThan(50); expect([...E.values()].every(n => n === 2)).toBe(true); expect(R.reduce((s, r) => s + polyArea(r.rings), 0)).toBeCloseTo(w * h * k * k, 3); });
  it('le contour reste à moins de 0,4 % de la largeur de la limite détectée', () => { expect(MAX_SHIFT).toBeLessThan(.004); R.forEach((r, i) => r.rings.forEach(q => q.forEach(p => expect(Math.min(...raw[i].rings.map(o => lineDist(p, [...o, o[0]])))).toBeLessThan(w * k * .004 + k / 2)))); });
  it('une limite oblique perd son escalier', () => { const S = vectorize(grid(200, 100, (x, y) => +(y > 30 + x / 7)), 200, 100, 1, .85, 2)[0].rings[0].filter(p => p[1] > 5 && p[0] > 20 && p[0] < 180); expect(S.every(p => Math.abs(p[1] - 30.5 - p[0] / 7) < .6)).toBe(true); });
  it('retire le crochet terminal et conduit la ligne jusqu’au cadre', () => { const l: Pt[] = [[3, 100], [500, 100], [501, 110]], q = fairLines([l], 800, 800, 1, 1.4)[0]; expect(q[0][0]).toBeCloseTo(0, 5); expect(Math.max(...q.map(p => p[1]))).toBeLessThan(103); });
});
describe('raster', () => {
  it('le flou conserve une constante', () => { const a = new Float32Array(400).fill(.7); for (const v of blur(a, 20, 20, 4)) expect(v).toBeCloseTo(.7, 5); });
  it('le tamis fond les petites plages dans leur voisine', () => { const L = grid(30, 30, (x, y) => x === 5 && y === 5 ? 3 : 0); expect(sieve(L, 30, 30, () => 4).every(v => v === 0)).toBe(true); });
  it('compte les composantes', () => { expect(components(grid(10, 10, x => x < 3 ? 1 : x > 6 ? 1 : 0), 10, 10).C.length).toBe(3); });
  it('le squelette est fin et le tracé suit la ligne malgré une lacune', () => { const m = grid(120, 60, (x, y) => Math.abs(y - 30) <= 2 && !(x > 55 && x < 62) && x > 3 && x < 116 ? 1 : 0); const t = thin(m, 120, 60); let c = 0; for (let x = 20; x < 50; x++) { let k = 0; for (let y = 0; y < 60; y++) k += t[y * 120 + x]; c = Math.max(c, k); } expect(c).toBe(1); const n = traceLines(m, 120, 60, 1, { gap: 14, min: 20, spur: 5, eps: 1 }); expect(n.lines.length).toBe(1); expect(lineLen(n.lines[0])).toBeGreaterThan(100); });
  it('un croisement en T donne un nœud de degré 3', () => { const m = grid(80, 80, (x, y) => (Math.abs(y - 40) <= 1 && x > 4 && x < 75) || (Math.abs(x - 40) <= 1 && y > 40 && y < 75) ? 1 : 0); const n = traceLines(m, 80, 80, 1, { gap: 4, min: 10, spur: 5, eps: 1 }); expect(n.nodes.some(o => o.deg === 3)).toBe(true); expect(n.lines.length).toBe(2); });
});
describe('géométrie', () => {
  it('simplifie sans déplacer les extrémités', () => { const p: Pt[] = Array.from({ length: 50 }, (_, i) => [i, Math.sin(i / 5)]), q = chaikin(rdp(p, .3), 2); expect(q[0]).toEqual(p[0]); expect(q[q.length - 1]).toEqual(p[49]); });
  it('le point intérieur tombe dans un polygone concave', () => { const r: Pt[][] = [[[0, 0], [10, 0], [10, 10], [8, 10], [8, 2], [2, 2], [2, 10], [0, 10]]]; expect(inPoly(innerPoint(r).p, r)).toBe(true); });
});
