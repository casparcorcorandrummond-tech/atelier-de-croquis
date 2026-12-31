import { expect, test } from 'vitest';
import { barbules, controler, ecarterFilets, ecarterRochers, effacerGrille, petit, quadrillage, refusRail } from '../../src/recognition/temoins';
import type { Grid, Pt } from '../../src/core/types';
/** Images fabriquées : aucune carte réelle n'est nécessaire, ni diffusée. */
const toile = (W: number, H: number, c = [255, 255, 255]) => { const data = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) data.set([...c, 255], i * 4); const px = (x: number, y: number, c: number[]) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) data.set([...c, 255], (y * W + x) * 4); }; return { width: W, height: H, data, px }; };
const grille = (W: number, H: number): Grid => ({ w: W / 2, h: H / 2, k: 2, surf: Array.from({ length: 11 }, () => new Float32Array(W * H / 4)), line: Array.from({ length: 9 }, () => new Float32Array(W * H / 4)) });
const max = (a: Float32Array) => a.reduce((m, v) => Math.max(m, v), 0);
const lum = (I: ReturnType<typeof toile>) => Uint8Array.from({ length: I.width * I.height }, (_, i) => I.data[i * 4]);

test('quadrillage : trait bleu incliné et trait noir reconnus, ligne sinueuse et ligne interrompue ignorées', () => {
  const I = toile(800, 600); for (let y = 0; y < 600; y++) { I.px(200 - y * .05, y, [120, 200, 230]); I.px(500 + 25 * Math.sin(y / 60), y, [20, 20, 20]); if (y < 300) I.px(700, y, [20, 20, 20]); } for (let x = 0; x < 800; x++) I.px(x, 400 + x * .05, [20, 20, 20]);
  const Q = quadrillage(I); expect(Q.map(q => q.vertical).sort()).toEqual([false, true]); expect(Q.find(q => q.vertical)!.a).toBeCloseTo(200, -1);
});
test('quadrillage : la voie ferrée et la rivière inventées disparaissent, une rivière qui le croise reste', () => {
  const g = grille(400, 400); for (let i = 0; i < 200; i++) { g.line[3][i * 200 + 100] = .9; g.line[4][i * 200 + 100] = .9; g.line[4][60 * 200 + i] = .9; g.line[1][i * 200 + 100] = .9; }
  effacerGrille(g, [{ vertical: true, a: 200, b: 0, part: .9 }]); expect(g.line[3].some(v => v > 0)).toBe(false); expect(g.line[4][30 * 200 + 100]).toBe(0); expect(g.line[4][60 * 200 + 40]).toBeCloseTo(.9); expect(g.line[4].filter(v => v > .5).length).toBeGreaterThan(190); expect(g.line[1][30 * 200 + 100]).toBeCloseTo(.9); // les routes ne sont pas touchées
});
test('voie ferrée : barbules exigées, abstention sur petite image', () => {
  const I = toile(1600, 1600); for (let x = 100; x < 900; x++) for (let e = 0; e < 3; e++) { I.px(x, 300 + e, [0, 0, 0]); I.px(x, 600 + e, [0, 0, 0]); } for (let x = 100; x < 900; x += 14) for (let e = -3; e < 6; e++) for (let u = 0; u < 3; u++) I.px(x + u, 300 + e, [0, 0, 0]);
  const L = lum(I), rail: Pt[] = [[100, 301], [899, 301]], chemin: Pt[] = [[100, 601], [899, 601]], o = { lum: L, W: 1600, H: 1600 }; expect(barbules(L, 1600, 1600, rail)!).toBeGreaterThan(.3); expect(barbules(L, 1600, 1600, chemin)!).toBeLessThan(.1);
  expect(refusRail(rail, .8, o)).toBeNull(); expect(refusRail(chemin, .5, o)).toMatch(/barbules/); expect(refusRail(chemin, .7, o), 'voie lisse mais bien lue, grande image').toBeNull(); expect(refusRail([[0, 0], [100, 0]], .9, { W: 800, H: 600 })).toMatch(/trop petite/); expect(refusRail([[0, 0], [220, 0]], .55, { W: 800, H: 600 })).toBeNull(); expect(refusRail([[0, 0], [100, 0]], .5, { W: 1600, H: 1600 })).toBeNull();
});
test('routes, petite image : courbe orangée écartée, route à remplissage jaune gardée', () => {
  const I = toile(600, 600), g = grille(600, 600); for (let x = 0; x < 600; x++) { for (let e = 0; e < 8; e++) I.px(x, 100 + e, [250, 235, 60]); for (let e = 0; e < 4; e++) I.px(x, 400 + e, [225, 120, 70]); } for (let x = 0; x < 300; x++) for (let e = 0; e < 4; e++) { g.line[1][(50 + e) * 300 + x] = .9; g.line[1][(199 + e) * 300 + x] = .9; }
  ecarterFilets(g, I); expect(g.line[1][51 * 300 + 150]).toBeCloseTo(.9); expect(g.line[1][200 * 300 + 150]).toBeLessThan(.4);
});
test('rochers : traits noirs maigres écartés et bâti non proposé ; bâtiments pleins gardés ; grande image non concernée', () => {
  const scene = (W: number, plein: boolean) => { const I = toile(W, W), g = grille(W, W); for (let y = 100; y < 300; y++) for (let x = 100; x < 300; x++) { if (plein ? x % 20 < 10 && y % 20 < 10 : (x + y) % 3 === 0) I.px(x, y, [10, 10, 10]); if (!(x % 2) && !(y % 2)) { const i = y / 2 * W / 2 + x / 2; g.surf[5][i] = .9; g.line[5][i] = plein ? +(x % 20 < 10 && y % 20 < 10) : .9; } } return { I, g }; };
  const a = scene(600, false); expect(ecarterRochers(a.g, a.I)).toBeGreaterThan(.5); expect(max(a.g.surf[5])).toBe(0); const b = scene(600, true); expect(ecarterRochers(b.g, b.I)).toBe(0); expect(max(b.g.surf[5])).toBeCloseTo(.9);
  const c = scene(1300, false); expect(petit(1300, 1300)).toBe(false); expect(controler(c.g, c.I).rochers).toBe(0); expect(max(c.g.surf[5])).toBeCloseTo(.9);
});
