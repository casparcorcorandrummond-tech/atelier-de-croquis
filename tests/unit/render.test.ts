import { describe, expect, it } from 'vitest';
import type { Feature, Project, Pt } from '../../src/core/types';
import { coastLines, placeLabels, renderSheet, STY, textW } from '../../src/render/render';
import { FIG } from '../../src/render/symbols';
import { vectorize } from '../../src/recognition/raster';
import { sharedBorder } from '../../src/core/geom';
const feat = (o: Partial<Feature> & Pick<Feature, 'id' | 'kind' | 'rings'>): Feature => ({ cat: 'x', conf: 1, method: 'calcul', status: 'observe', evidence: '', item: o.id, ...o });
/** Un objet par figuré demandé. */
function projet(figs: string[], extra: Feature[] = [], W = 1600, H = 1600): Project {
  const features = figs.map((f, i): Feature => { const y = 60 + i * 60; return feat({ id: 'f' + i, kind: FIG[f].k, rings: FIG[f].k === 'point' ? [[[700, y]]] : FIG[f].k === 'line' ? [[[100, y], [500, y]]] : [[[900, y], [1300, y], [1300, y + 40], [900, y + 40]]] }); });
  return { v: 2, W, H, doc: 'plan_ign', docConf: 1, mode: 'concours', place: '', subject: '', features: [...features, ...extra], geo: null, scaleM: null, north: null, source: '', author: '', style: 'net', created: '', interp: { title: 'Titre', problematique: '', parts: [{ id: 'p', title: 'Partie' }], items: figs.map((fig, i) => ({ id: 'f' + i, part: 'p', label: 'Entrée ' + i, fig, why: '' })), observations: [], uncertainties: [], situation: '', plan: [], vocabulary: [], questions: [], errors: [] } };
}
const attrs = (s: string, a: string) => [...s.matchAll(new RegExp(` ${a}="([\\d.]+)"`, 'g'))].map(m => +m[1]);
const parts = (P: Project) => { const s = renderSheet(P).svg, a = s.indexOf('<svg x='), b = s.indexOf('</svg>', a), k = +/<svg [^>]*? width="([\d.]+)"/.exec(s.slice(a))![1] / P.W; return { s, map: s.slice(a, b), leg: s.slice(b), k }; };
describe('planche', () => {
  it('la légende reprend les figurés de la carte à la même dimension', () => {
    for (const fig of Object.keys(FIG)) { const { map, leg, k } = parts(projet([fig])); const f = FIG[fig];
      if (f.k === 'zone') { const pat = (t: string) => /<pattern[^>]* width="([\d.]+)" height="([\d.]+)"/.exec(t)!.slice(1).map(Number), m = pat(map), l = pat(leg); expect(Math.abs(l[0] - m[0] * k)).toBeLessThan(.15); expect(Math.abs(l[1] - m[1] * k)).toBeLessThan(.15); }
      else if (f.k === 'line') { const c = `stroke="${f.c}"`, w = (t: string) => attrs(t.slice(t.indexOf(c)), 'stroke-width')[0]; expect(Math.abs(w(leg) - w(map) * k)).toBeLessThan(.12); }
      else if (f.sh === 'cercle') expect(Math.abs(attrs(leg, 'r')[0] - attrs(map, 'r')[0] * k)).toBeLessThan(.12); }
  });
  it('une entrée de légende par figuré dessiné, aucune pour un figuré absent ou masqué', () => { const P = projet(['urbain', 'foret', 'autoroute', 'noyau', 'mer']); P.features[1].hidden = true; P.interp.items[4].hidden = true; const { leg } = parts(P); expect([...leg.matchAll(/Entrée (\d)/g)].map(m => m[1])).toEqual(['0', '2', '3']); });
  it('vingt entrées tiennent dans la feuille, en portrait comme en paysage', () => { for (const [W, H] of [[1600, 1600], [1000, 1600], [1600, 800]]) { const P = projet(Object.keys(FIG).slice(0, 20), [], W, H); P.interp.problematique = 'Comment ce territoire est-il organisé ? '.repeat(6); const { leg } = parts(P); expect([...leg.matchAll(/Entrée \d+/g)].length).toBe(20); expect(Math.max(...attrs(leg, 'y'))).toBeLessThan(1240); } });
  it('échappe tout texte saisi', () => { const x = '<img src=x onerror="a">&'; const P = projet(['urbain'], [feat({ id: 'l', kind: 'label', name: x, rings: [[[800, 800]]] })]); P.interp.title = P.source = P.author = P.interp.problematique = P.interp.items[0].label = P.interp.parts[0].title = x; expect(renderSheet(P).svg).not.toContain('<img'); });
});
describe('toponymes', () => {
  it('ne se chevauchent pas, évitent les points et préfèrent une position sans ligne', () => {
    const P = projet(['pole_majeur', 'route_principale']); P.features[0].rings = [[[800, 800]]]; P.features[1].rings = [[[100, 760], [1500, 760]]];
    const L = [{ p: [800, 800] as Pt, name: 'Grenoble', style: 'commune' as const, prio: 1e7, r: 13 }, ...Array.from({ length: 12 }, (_, i) => ({ p: [780 + i * 12, 830 + i * 9] as Pt, name: 'Commune ' + i, style: 'lieu' as const, prio: i, r: 2, fixed: i % 2 > 0 }))];
    const o = placeLabels(P, L, 20), u = 1.6; expect(o.length).toBeGreaterThan(3); const B = o.map(({ p, i }) => { const s = STY[L[i].style], z = s.z * u, w = textW(L[i].name, z, s.b, s.serif) / 2; return [p[0] - w, p[1] - z * .8, p[0] + w, p[1] + z * .2]; });
    B.forEach((a, i) => { expect(a[0] < 820 && a[2] > 780 && a[1] < 820 && a[3] > 780).toBe(false); B.slice(i + 1).forEach(b => expect(a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]).toBe(false)); });
    const g = B[o.findIndex(q => q.i === 0)]; expect(g[1] < 760 && g[3] > 760).toBe(false);
  });
});
describe('trait de côte', () => {
  it('suit exactement la limite dessinée entre mer et terre', () => {
    const w = 200, h = 150, R = vectorize(Uint8Array.from({ length: w * h }, (_, i) => +((i % w) > 90 + 20 * Math.sin(Math.floor(i / w) / 14))), w, h, 2, 1.7, 2), Z = R.map((r, i) => feat({ id: 'z' + i, kind: 'zone', cat: r.lab ? 'mer' : 'espace_ouvert', rings: r.rings }));
    const rough: Pt[] = Array.from({ length: 30 }, (_, i) => [2 * (90 + 20 * Math.sin(i * 5 / 14)) + 2, i * 10]), P = projet([], [...Z, feat({ id: 'c', kind: 'line', cat: 'trait_cote', rings: [rough] })], 400, 300), c = coastLines(P).get('c')!;
    expect(c.length).toBe(1); const S = new Set(Z[0].rings[0].map(String)), T = new Set(Z[1].rings[0].map(String)); expect(c[0].every(p => S.has(String(p)) && T.has(String(p)))).toBe(true); expect(sharedBorder(Z[0].rings, [])).toEqual([]);
  });
});
