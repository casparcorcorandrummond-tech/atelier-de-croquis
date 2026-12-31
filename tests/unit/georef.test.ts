import { describe, expect, it } from 'vitest';
import raw from '../../public/data/communes.json';
import { findPlace, georeference, lev, merc, norm, parseCommunes, project, situate, type Named } from '../../src/recognition/georef';
const all = parseCommunes(raw as any), W = 1600, H = 1600;
const scene = (lon: number, lat: number, mpp: number, noise = 0) => { const s = Math.cos(lat * Math.PI / 180) / mpp, [X, Y] = merc(lon, lat); let k = 1; const R = () => ((k = k * 16807 % 2147483647) / 2147483647 - .5) * 2 * noise; return all.map(c => { const [x, y] = merc(c.lon, c.lat); return { c, x: (x - X) * s + W / 2 + R(), y: -(y - Y) * s + H / 2 + R() }; }).filter(o => o.x > 0 && o.y > 0 && o.x < W && o.y < H); };
describe('calage', () => {
  it('retrouve échelle et nord autour de Grenoble malgré le bruit', () => { const v = scene(5.735, 45.19, 6, 25), ws: Named[] = v.map(o => ({ text: o.c.name.toUpperCase(), x: o.x, y: o.y, conf: .9, h: 20 })); const g = georeference(ws, all, W, H)!; expect(g).toBeTruthy(); expect(Math.abs(g.geo.mPerPx - 6)).toBeLessThan(.35); expect(Math.abs(g.geo.rotDeg)).toBeLessThan(1); const p = project(g.geo, all.find(c => c.name === 'Grenoble')!), q = v.find(o => o.c.name === 'Grenoble')!; expect(Math.hypot(p[0] - q.x, p[1] - q.y)).toBeLessThan(45); });
  it('refuse de caler des noms placés au hasard', () => { let k = 5; const R = () => (k = k * 16807 % 2147483647) / 2147483647; let ok = 0; for (let t = 0; t < 12; t++) { const ws: Named[] = Array.from({ length: 14 }, () => ({ text: all[Math.floor(R() * all.length)].name, x: R() * W, y: R() * H, conf: .9, h: 20 })); if (georeference(ws, all, W, H)) ok++; } expect(ok).toBe(0); });
  it('refuse quand les bons noms sont mélangés', () => { const v = scene(3.4, 49.04, 7).slice(0, 14), ws = v.map((o, i) => ({ text: o.c.name, x: v[(i * 5 + 3) % v.length].x, y: v[(i * 5 + 3) % v.length].y, conf: .9, h: 20 })); expect(georeference(ws, all, W, H)).toBeNull(); });
  it('normalise et mesure les écarts', () => { expect(norm("St-Martin-d'Hères")).toBe('SAINTMARTINDHERES'); expect(lev('GRENOBLE', 'GRENOBIE', 2)).toBe(1); });
  it('situe un territoire', () => { const c = findPlace('Saint-Malo', all)!; expect(situate(c, all)).toMatch(/Ille-et-Vilaine.*Rennes/); });
});
