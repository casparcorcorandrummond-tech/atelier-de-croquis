/** Lecture du sujet : règles locales et explicites. Un thème n'est retenu que si la carte montre de quoi le traiter ;
 *  chacun dit ce que la carte montre, ce qu'elle ne montre pas, et quel document demander. */
export type Theme = 'risque_littoral' | 'risque_inondation' | 'risque_montagne' | 'urbanisation' | 'rural' | 'transport' | 'industrie' | 'tourisme' | 'montagne' | 'littoral' | 'vallee';
const plat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ');
const RISQUE = /\b(risques?|aleas?|vulnerab\w*|expos\w+|submersion\w*|inond\w*|erosion|catastroph\w*|tempetes?|crues?|resilien\w*|avalanch\w*|menac\w*)\b/;
export interface Terrain { mer: boolean; eau: boolean; pente: boolean; montagne: boolean; axes: boolean; activites: boolean; bati: number; ouvert: number }
export interface Lecture { theme: Theme | null; second: Theme | null; autres: Theme[]; refuse: string | null; partiel: string | null; evolution: boolean; compris: boolean }
/** Règles hors risques : thème, mots du sujet, condition sur la carte, raison du refus. */
const REGLES: [Theme, RegExp, (t: Terrain) => boolean, string][] = [
  ['tourisme', /\b(touris\w*|balneaire\w*|loisirs?|stations?|villegiature|vacanc\w*|recreati\w*)\b/, t => t.mer || t.pente || t.eau, 'le tourisme, mais ni rivage, ni plan d’eau, ni relief marqué n’ont été reconnus'],
  ['industrie', /\b(industri\w*|portuaires?|ports?|zones? d activites?|espaces? productifs?|usines?|logisti\w*|productions?|energ\w*|desindustriali\w+)\b/, t => t.activites, 'les activités productives, mais aucun espace d’activités étendu n’a été reconnu'],
  ['transport', /\b(transports?|mobilites?|reseaux?|axes?|circul\w*|carrefours?|accessibilite|flux|routes?|ferroviaires?|enclave\w*|desenclave\w*)\b/, t => t.axes, 'les transports, mais aucun axe important n’a été reconnu'],
  ['urbanisation', /\b(urbani\w*|periurbani\w*|villes?|urbains?|urbaines?|metropol\w*|agglomerations?|etalement|banlieues?|quartiers?)\b/, t => t.bati > .04, 'la ville, mais le bâti reconnu est très réduit'],
  ['rural', /\b(rur\w+|agric\w*|agraires?|campagnes?|villages?|paysans?|vignobles?|viti\w*|cultures?|terroirs?)\b/, t => t.ouvert > .3 && t.bati < .38, 'l’espace rural, mais la carte montre surtout du bâti, de l’eau ou des forêts'],
  ['vallee', /\bvallees?\b/, t => t.eau, 'une vallée, mais aucun cours d’eau important n’a été reconnu'],
  ['montagne', /\b(montagn\w*|alpin\w*|versants?|avalanch\w*|altitude|alpes|pyrenees|vosges|jura)\b/, t => t.pente, 'la montagne, mais aucune forte pente étendue n’a été reconnue'],
  ['littoral', /\b(littora\w*|cot(e|es|ier|iers|iere|ieres)|rivages?|maritimes?|plages?|submersion\w*|mer)\b/, t => t.mer, 'le littoral, mais aucun rivage n’a été reconnu'],
];
/** Thèmes dont les objets se recouvrent : le premier traite déjà le second. */
const COUVRE: Partial<Record<Theme, Theme[]>> = { tourisme: ['littoral', 'montagne', 'vallee'], vallee: ['montagne'], risque_littoral: ['littoral'], risque_inondation: ['vallee'], risque_montagne: ['montagne', 'vallee'] };
/** `refuse` : le sujet est compris, mais la carte ne montre pas l'objet dont il parle. `second` : sujet croisé, à traiter comme une relation.
 *  `partiel` : une moitié du sujet croisé n'est pas lisible sur la carte. `autres` : thèmes au-delà de deux, signalés et non traités. */
export function lireSujet(sujet: string, t: Terrain): Lecture {
  const s = plat(sujet).replace(/-sur-mer\b/g, ''), a = (r: RegExp) => r.test(s), evolution = a(/\b(etalement|periurbani\w+|mutations?|evolutions?|dynamiques?|croissance|deprise|recompositions?|transformations?|renouvellement|reconversion|recul|nouve\w+|desindustriali\w+|metropolisation)\b/);
  if (!s.trim()) return { theme: null, second: null, autres: [], refuse: null, partiel: null, evolution, compris: false };
  const cote = a(REGLES[7][1]), mont = a(REGLES[6][1]); let lus: { th: Theme; ok: boolean; non: string; at: number }[] = [];
  for (const [th, r, ok, non] of REGLES) { const m = r.exec(s); if (m) lus.push({ th, ok: ok(t), non, at: m.index }); }
  // « espaces productifs agricoles » : l'adjectif précise le premier terme, ce n'est pas un second thème
  if (lus.some(x => x.th === 'rural') && !/\b(industri|port|zones? d activ|usine|logisti|energ|desindus)/.test(s)) lus = lus.filter(x => x.th !== 'industrie');
  lus.sort((x, y) => x.at - y.at);
  if (a(RISQUE)) {
    const R = (th: Theme, ok: boolean, non: string) => { lus = [{ th, ok, non, at: -1 }, ...lus.filter(x => x.th !== 'littoral' && x.th !== 'montagne' && x.th !== 'vallee' && x.th !== th)]; };
    if (a(/\b(industriels?|technologiques?|seveso)\b/)) R('industrie', t.activites, 'des risques industriels, mais aucun espace d’activités étendu n’a été reconnu');
    else if (cote) R('risque_littoral', t.mer, 'des risques littoraux, mais aucun rivage n’a été reconnu'); else if (mont) R('risque_montagne', t.pente, 'des risques de montagne, mais aucune forte pente étendue n’a été reconnue');
    else if (a(/\b(inond\w*|crues?|fluvia\w*|vallees?)\b/)) R(t.eau || !t.mer ? 'risque_inondation' : 'risque_littoral', t.eau || t.mer, 'des inondations, mais aucun cours d’eau important n’a été reconnu');
    else R(t.mer ? 'risque_littoral' : t.montagne ? 'risque_montagne' : 'risque_inondation', t.mer || t.montagne || t.eau, 'des risques, mais ni rivage, ni grand cours d’eau, ni forte pente étendue n’ont été reconnus');
  }
  for (const [x, L] of Object.entries(COUVRE) as [Theme, Theme[]][]) if (lus.some(l => l.th === x && l.ok)) lus = lus.filter(l => !L.includes(l.th));
  const ok = lus.filter(x => x.ok), non = lus.filter(x => !x.ok).map(x => x.non).join(' ; et sur ') || null;
  return { theme: ok[0]?.th ?? null, second: ok[1]?.th ?? null, autres: ok.slice(2).map(x => x.th), refuse: ok.length ? null : non, partiel: ok.length ? non : null, evolution, compris: lus.length > 0 };
}
export const NOM: Record<Theme, string> = { risque_littoral: 'l’exposition au risque littoral', risque_inondation: 'l’exposition au risque d’inondation', risque_montagne: 'l’exposition aux risques de montagne', urbanisation: 'la ville', rural: 'l’espace rural', transport: 'les transports', industrie: 'les activités productives', tourisme: 'le tourisme', montagne: 'la montagne', littoral: 'le littoral', vallee: 'la vallée' };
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
  vallee: { absent: 'Elle ne montre ni les crues, ni l’ancienneté du peuplement, ni les flux dans la vallée.', docs: 'atlas des zones inondables, carte ancienne, comptages de trafic' },
  littoral: { absent: 'Elle ne montre ni les usages de la mer, ni la pression foncière.', docs: 'statistiques de logement et d’emploi, trafic portuaire, document d’urbanisme' },
};
