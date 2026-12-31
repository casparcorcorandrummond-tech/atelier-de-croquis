/** Objets écartés du croquis par la simplification : noms lisibles et remise en place. */
import type { Project } from '../core/types';
import { uid } from '../core/geom';
import { FIG } from '../render/symbols';
export const FIG_DE: Record<string, string> = { plan_eau: 'eau' };
export const CATN: Record<string, string> = { plan_eau: 'Plan d’eau', foret: 'Boisement', foret_pente: 'Versant boisé', versant_ouvert: 'Versant non boisé', lande: 'Landes et broussailles', vigne: 'Vignes ou vergers', urbain: 'Espace bâti', urbain_dense: 'Bâti serré', activites: 'Zone d’activités', estran: 'Estran ou marais', autoroute: 'Autoroute ou voie rapide', route_principale: 'Route principale', route_secondaire: 'Route secondaire', voie_ferree: 'Voie ferrée', cours_eau: 'Cours d’eau', pole_secondaire: 'Noyau secondaire', noyau: 'Village ou petit noyau', franchissement: 'Franchissement probable', rupture_pente: 'Rupture de pente', trait_cote: 'Trait de côte', espace_ouvert: 'Espace ouvert', mer: 'Mer',
  syn_foret: 'Boisements (synthèse)', syn_village: 'Villages (synthèse)', syn_pont: 'Franchissements (synthèse)', syn_contact: 'Contact du bâti (synthèse)', syn_mer: 'Eau (synthèse)', syn_marais: 'Eaux compartimentées (synthèse)', syn_riviere: 'Cours d’eau (synthèse)', syn_relief: 'Versants raides (synthèse)', syn_vigne: 'Vignes (synthèse)', syn_ouvert: 'Espaces ouverts (synthèse)', syn_bati: 'Bâti (synthèse)', syn_dense: 'Cœur dense (synthèse)', syn_activite: 'Activités (synthèse)', syn_autoroute: 'Voie rapide (synthèse)', syn_route: 'Route principale (synthèse)', syn_liaison: 'Route secondaire (synthèse)', syn_pied: 'Pied de versant (synthèse)', syn_coupure: 'Effet de coupure (synthèse)', syn_exposition: 'Exposition (synthèse)', syn_pole: 'Pôle (synthèse)', syn_estran: 'Frange amphibie (synthèse)', syn_pole2: 'Pôles secondaires (synthèse)', syn_rail: 'Voie ferrée (synthèse)' };
/** Remet un objet écarté : il rejoint son entrée de légende, rendue visible, ou une entrée créée dans la dernière partie. Null si c'est impossible. */
export function remettre(P: Project, id: string): Project | null {
  const f = P.features.find(x => x.id === id), I = P.interp; if (!f) return null; const fig = FIG_DE[f.cat] || f.cat; if (!Object.hasOwn(FIG, fig)) return null;
  let items = I.items, parts = I.parts, it = items.find(i => i.id === f.item) || items.find(i => i.fig === fig);
  if (!it) { if (!parts.length) parts = [{ id: uid(), title: 'Éléments remis dans le croquis' }]; it = { id: uid(), part: parts[parts.length - 1].id, label: CATN[f.cat] || 'Élément rétabli', fig, why: 'Entrée ajoutée en rétablissant un objet écarté.' }; items = [...items, it]; }
  else if (it.hidden) items = items.map(i => i.id === it!.id ? { ...i, hidden: false } : i);
  return { ...P, features: P.features.map(x => x.id === id ? { ...x, hidden: false, item: it!.id } : x), interp: { ...I, items, parts } };
}
