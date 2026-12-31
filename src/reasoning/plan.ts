/** Plan d'étude : il suit la légende telle que l'étudiant l'a corrigée, et relie chaque partie aux mesures qui la soutiennent. */
import type { Observation, Project } from '../core/types';
export interface Partie { id: string; title: string; points: string[]; preuves: Observation[] }
export function planDe(P: Project): Partie[] {
  const pris = new Set<string>();
  return P.interp.parts.map(p => { const its = P.interp.items.filter(i => i.part === p.id && !i.hidden), ids = new Set(its.map(i => i.id)), F = new Set(P.features.filter(f => !f.hidden && f.item && ids.has(f.item)).map(f => f.id));
    const preuves = P.interp.observations.filter(o => !pris.has(o.id) && (o.part ? o.part === p.id : (o.refs || []).some(r => F.has(r)))).sort((a, b) => +!!b.part - +!!a.part || +(b.status === 'interprete') - +(a.status === 'interprete')).slice(0, 3); preuves.forEach(o => pris.add(o.id));
    return { id: p.id, title: p.title, points: its.map(i => i.label), preuves }; }).filter(p => p.points.length);
}
