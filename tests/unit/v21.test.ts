import { describe, expect, it } from 'vitest';
import { lireSujet, LIMITES, type Terrain } from '../../src/reasoning/themes';
import { calageExact, calageFiable, distCote, project } from '../../src/recognition/georef';
import { analyse, hyst } from '../../src/reasoning/analyse';
import { planDe } from '../../src/reasoning/plan';
const mer: Terrain = { mer: true, eau: false, pente: false, montagne: false, axes: true, activites: false, bati: .1, ouvert: .4 }, alpes: Terrain = { ...mer, mer: false, eau: true, pente: true, montagne: true };
describe('lecture du sujet', () => {
  it.each([['Habiter un littoral exposé aux risques', mer, 'risque_littoral'], ['Risques et vulnérabilité', mer, 'risque_littoral'], ['Le risque d’inondation', alpes, 'risque_inondation'], ['Les risques en montagne', alpes, 'risque_montagne'], ['Habiter la montagne', alpes, 'montagne'], ['Mobilités et réseaux', mer, 'transport'], ['Tourisme et littoral', mer, 'tourisme'], ['Les espaces ruraux', mer, 'rural'], ['La périurbanisation', mer, 'urbanisation'], ['Aménager un littoral', mer, 'littoral']] as [string, Terrain, string][])('%s', (s, t, th) => expect(lireSujet(s, t).theme).toBe(th));
  it('refuse un thème que la carte ne montre pas', () => { const r = lireSujet('Un littoral exposé à la submersion', alpes); expect(r.theme).toBeNull(); expect(r.refuse).toMatch(/aucun rivage/); expect(lireSujet('Les espaces industriels', mer).refuse).toMatch(/activités/); });
  it('signale un sujet qui suppose une évolution', () => { expect(lireSujet('L’étalement urbain', mer).evolution).toBe(true); expect(lireSujet('La ville et ses axes', mer).evolution).toBe(false); });
  it('ne prétend pas comprendre un sujet inconnu', () => expect(lireSujet('Poésie du lieu', mer)).toMatchObject({ theme: null, refuse: null, compris: false }));
  it('dit pour chaque thème ce que la carte ne montre pas', () => { for (const l of Object.values(LIMITES)) { expect(l.absent).toMatch(/^Elle /); expect(l.docs.length).toBeGreaterThan(10); } });
});
describe('mesure et position', () => {
  it('cale exactement un exemple intégré', () => { const g = calageExact(5.735, 45.19, 9783.93962, 1600, 1600), p = project(g, { lon: 5.735, lat: 45.19 }); expect(p[0]).toBeCloseTo(800, 3); expect(p[1]).toBeCloseTo(800, 3); expect(g.mPerPx * 1600).toBeCloseTo(6895, -2); expect(project(g, { lon: 5.735, lat: 45.2 })[1]).toBeLessThan(800); });
  it('n’établit pas d’échelle sur trois ou quatre noms', () => { const g = { ...calageExact(5, 45, 9000, 1000, 1000), source: 'communes' as const }; expect(calageFiable({ ...g, n: 4, err: .01 })).toBe(false); expect(calageFiable({ ...g, n: 6, err: .04 })).toBe(false); expect(calageFiable({ ...g, n: 6, err: .02 })).toBe(true); expect(calageFiable({ ...g, source: 'manuel', n: 2 })).toBe(true); expect(calageFiable(null)).toBe(false); });
  it('situe la mer', () => { for (const [a, b] of [[1.61, 50.72], [-1.33, 46.32], [-2.39, 47.28], [4.9, 43.42], [-2.02, 48.64], [-1.17, 44.65]]) expect(distCote(a, b)).toBeLessThan(20); for (const [a, b] of [[6.13, 45.9], [5.73, 45.19], [6.87, 48.07], [3.4, 49.04]]) expect(distCote(a, b)).toBeGreaterThan(100); });
});
const lac = () => { const w = 120, n = w * w, z = () => new Float32Array(n), surf = Array.from({ length: 11 }, z), line = Array.from({ length: 9 }, z); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = y * w + x; surf[x > 60 ? 1 : (x - 25) ** 2 + (y - 60) ** 2 < 260 ? 5 : 0][i] = .95; if (surf[5][i]) line[5][i] = .5; if (Math.abs(y - 20) < 1.2 && x < 60) line[1][i] = .95; } for (let y = 80; y < 83; y++) for (let x = 5; x < 8; x++) { surf[0][y * w + x] = 0; surf[2][y * w + x] = .95; } return { w, h: w, k: 8, surf, line }; };
describe('mer ou lac', () => {
  it('ne nomme jamais « mer » une étendue loin de tout rivage', () => { const a = analyse(lac(), 'concours', 'topo25', { littoral: false }); expect(a.m.sea).toBe(false); expect(a.m.lake).toBe(true); expect(a.features.some(f => f.cat === 'mer')).toBe(false); });
  it('sans indice maritime, reste prudent et le dit', () => { const a = analyse(lac(), 'concours', 'topo25', {}); expect(a.m.sea).toBe(false); expect(a.warnings.join()).toMatch(/sans indice maritime/); });
  it('reconnaît la mer près du rivage', () => expect(analyse(lac(), 'concours', 'topo25', { littoral: true }).m.sea).toBe(true));
});
describe('réseaux', () => {
  it('l’hystérésis prolonge un tracé net sans garder une tache faible', () => { const w = 60, p = new Float32Array(w * w); for (let x = 5; x < 55; x++) p[30 * w + x] = x > 25 && x < 33 ? .3 : .8; for (let x = 5; x < 20; x++) p[10 * w + x] = .3; const m = hyst(p, w, w, .45, .25, w); expect(m[30 * w + 29]).toBe(1); expect(m[10 * w + 10]).toBe(0); });
});
it('le plan suit la légende corrigée et n’utilise chaque preuve qu’une fois', () => {
  const P: any = { features: [{ id: 'f', item: 'i' }, { id: 'g', item: 'j' }, { id: 'h', item: 'i', hidden: true }], interp: { parts: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }], items: [{ id: 'i', part: 'a', label: 'un' }, { id: 'j', part: 'b', label: 'deux' }, { id: 'k', part: 'c', label: 'trois', hidden: true }], observations: [{ id: 'o', refs: ['f', 'g'], status: 'observe', text: 't' }, { id: 'q', refs: ['h'], status: 'observe', text: 'u' }] } };
  const p = planDe(P); expect(p.map(x => x.title)).toEqual(['A', 'B']); expect(p[0].preuves.map(o => o.id)).toEqual(['o']); expect(p[1].preuves).toEqual([]);
});
