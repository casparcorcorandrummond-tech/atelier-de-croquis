/** Lecture du sujet : règles locales et explicites. Un thème n'est retenu que si la carte montre de quoi le traiter ;
 *  chacun dit ce que la carte montre, ce qu'elle ne montre pas, et quel document demander. */
export type Theme = 'risque_littoral' | 'risque_inondation' | 'risque_montagne' | 'urbanisation' | 'rural' | 'transport' | 'industrie' | 'tourisme' | 'montagne' | 'littoral';
const plat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ');
const RISQUE = /\b(risques?|aleas?|vulnerab\w*|expos\w+|submersion\w*|inond\w*|erosion|catastroph\w*|tempetes?|crues?|resilien\w*|avalanch\w*|menac\w*)\b/;
export interface Terrain { mer: boolean; eau: boolean; pente: boolean; montagne: boolean; axes: boolean; activites: boolean; bati: number; ouvert: number }
export interface Lecture { theme: Theme | null; refuse: string | null; evolution: boolean; compris: boolean }
/** `refuse` : le sujet est compris, mais la carte ne montre pas l'objet dont il parle. */
export function lireSujet(sujet: string, t: Terrain): Lecture {
  const s = plat(sujet), a = (r: RegExp) => r.test(s), evolution = a(/\b(etalement|periurbani\w+|mutations?|evolutions?|dynamiques?|croissance|deprise|recompositions?|transformations?|renouvellement|reconversion|recul|nouve\w+|desindustriali\w+|metropolisation)\b/);
  const mk = (theme: Theme | null, refuse: string | null = null): Lecture => ({ theme, refuse, evolution, compris: !!theme || !!refuse }); if (!s.trim()) return mk(null);
  const cote = a(/\b(littora\w*|cot(e|es|ier|iers|iere|ieres)|rivages?|maritimes?|plages?|submersion\w*|mer)\b/), mont = a(/\b(montagn\w*|alpin\w*|versants?|avalanch\w*|altitude|alpes|pyrenees|vosges|jura)\b/);
  if (a(RISQUE)) {
    if (a(/\b(industriels?|technologiques?|seveso)\b/)) return t.activites ? mk('industrie') : mk(null, 'des risques industriels, mais aucun espace d’activités étendu n’a été reconnu');
    if (cote) return t.mer ? mk('risque_littoral') : mk(null, 'des risques littoraux, mais aucun rivage n’a été reconnu'); if (mont) return t.pente ? mk('risque_montagne') : mk(null, 'des risques de montagne, mais aucune forte pente étendue n’a été reconnue');
    if (a(/\b(inond\w*|crues?|fluvia\w*|vallees?)\b/)) return t.eau ? mk('risque_inondation') : t.mer ? mk('risque_littoral') : mk(null, 'des inondations, mais aucun cours d’eau important n’a été reconnu');
    return t.mer ? mk('risque_littoral') : t.montagne ? mk('risque_montagne') : t.eau ? mk('risque_inondation') : mk(null, 'des risques, mais ni rivage, ni grand cours d’eau, ni forte pente étendue n’ont été reconnus');
  }
  if (a(/\b(touris\w*|balneaire\w*|loisirs?|stations?|villegiature|vacanc\w*|recreati\w*)\b/)) return t.mer || t.pente || t.eau ? mk('tourisme') : mk(null, 'le tourisme, mais ni rivage, ni plan d’eau, ni relief marqué n’ont été reconnus');
  if (a(/\b(industri\w*|portuaires?|ports?|zones? d activites?|espaces? productifs?|usines?|logisti\w*|productions?|energ\w*|desindustriali\w+)\b/)) return t.activites ? mk('industrie') : mk(null, 'les activités productives, mais aucun espace d’activités étendu n’a été reconnu');
  if (a(/\b(transports?|mobilites?|reseaux?|axes?|circul\w*|carrefours?|accessibilite|flux|routes?|ferroviaires?|enclave\w*|desenclave\w*)\b/)) return t.axes ? mk('transport') : mk(null, 'les transports, mais aucun axe important n’a été reconnu');
  if (a(/\b(urbani\w*|periurbani\w*|villes?|urbains?|urbaines?|metropol\w*|agglomerations?|etalement|banlieues?|quartiers?)\b/)) return t.bati > .04 ? mk('urbanisation') : mk(null, 'la ville, mais le bâti reconnu est très réduit');
  if (a(/\b(rur\w+|agric\w*|agraires?|campagnes?|villages?|paysans?|vignobles?|viti\w*|cultures?|terroirs?)\b/)) return t.ouvert > .3 && t.bati < .38 ? mk('rural') : mk(null, 'l’espace rural, mais la carte montre surtout du bâti, de l’eau ou des forêts');
  if (mont) return t.pente ? mk('montagne') : mk(null, 'la montagne, mais aucune forte pente étendue n’a été reconnue'); if (cote) return t.mer ? mk('littoral') : mk(null, 'le littoral, mais aucun rivage n’a été reconnu'); return mk(null);
}
/** Ce que la carte seule ne peut pas établir, et le document qui le permettrait. */
export const LIMITES: Record<Theme, { absent: string; docs: string }> = {
  risque_littoral: { absent: 'Elle ne montre ni les zones réellement submergées, ni la fréquence des événements, ni le recul du trait de côte.', docs: 'plan de prévention des risques littoraux, repères ou récits de submersion, photographies aériennes anciennes' },
  risque_inondation: { absent: 'Elle ne montre ni l’étendue des crues, ni leur fréquence, ni l’efficacité des ouvrages.', docs: 'plan de prévention du risque inondation, atlas des zones inondables, repères de crue' },
  risque_montagne: { absent: 'Elle ne montre ni les avalanches, ni les glissements de terrain, ni leur fréquence.', docs: 'plan de prévention des risques naturels, carte de localisation des avalanches, chronique d’événements' },
  urbanisation: { absent: 'Elle ne date pas les quartiers et ne prouve aucun étalement récent.', docs: 'carte ou photographie aérienne ancienne, population communale à deux dates' },
  rural: { absent: 'Elle ne distingue pas les cultures des prairies et ne dit rien des exploitations.', docs: 'recensement agricole ou registre parcellaire, population communale' },
  transport: { absent: 'Elle montre des infrastructures, pas des flux : aucun trafic ne s’y lit.', docs: 'comptages routiers, fréquence des trains, déplacements domicile-travail' },
  industrie: { absent: 'Elle ne dit ni la nature exacte des activités, ni l’emploi, ni les risques.', docs: 'liste des établissements, emploi par secteur, plan de prévention des risques technologiques s’il existe' },
  tourisme: { absent: 'Elle ne prouve aucune fréquentation touristique.', docs: 'capacité d’hébergement, part des résidences secondaires, carte touristique' },
  montagne: { absent: 'Elle ne dit rien de l’enneigement, de la saisonnalité ni des revenus.', docs: 'données d’enneigement, population et emploi, plan des pistes ou des équipements' },
  littoral: { absent: 'Elle ne montre ni les usages de la mer, ni la pression foncière.', docs: 'statistiques de logement et d’emploi, trafic portuaire, document d’urbanisme' },
};
