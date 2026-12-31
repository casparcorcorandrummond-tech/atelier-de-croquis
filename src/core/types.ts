/** Types partagés par tous les modules. Toutes les coordonnées sont en pixels de l'image normalisée. */
export type Pt = [number, number];
export type DocType = 'plan_ign' | 'topo25' | 'photo' | 'ancienne';
export type Mode = 'concours' | 'detaille' | 'khole' | 'synthese';

/** Statut épistémique d'un objet : ce qui est vu, ce qui vient d'une base embarquée, ce qui est interprété. */
export type Status = 'observe' | 'reference' | 'interprete' | 'incertain' | 'manuel';
export type Method = 'segmentation' | 'graphe' | 'ocr' | 'referentiel' | 'calcul' | 'manuel';

export interface Feature {
  id: string;
  cat: string;                 // clé de l'ontologie
  kind: 'zone' | 'line' | 'point' | 'label';
  rings: Pt[][];               // zone : anneaux (pair-impair) ; line : tracés ; point/label : [[p]]
  item?: string;               // entrée de légende
  conf: number;                // 0..1, calculée, jamais décorative
  method: Method;
  status: Status;
  evidence: string;            // justification lisible par l'étudiant
  name?: string;
  size?: number;               // rang visuel (points, toponymes)
  hidden?: boolean;
  rang?: 1 | 2;                // synthèse : 1 essentiel, 2 contexte
  rot?: number;
  ep?: number;                 // épaisseur d'une ligne, en pixels de l'image (largeur mesurée d'un cours d'eau)
  note?: string;               // annotation de l'étudiant
  style?: 'commune' | 'lieu' | 'eau' | 'relief';
}

export interface LegendItem { id: string; part: string; label: string; fig: string; color?: string; why: string; hidden?: boolean }
export interface LegendPart { id: string; title: string }
export interface Georef { a: number; b: number; tx: number; ty: number; mPerPx: number; rotDeg: number; rmsPx: number; n: number; err?: number; source: 'communes' | 'manuel' | 'metadonnees' }
export interface Observation { id: string; text: string; measure?: string; conf: number; status: Status; refs: string[]; part?: string }
/** Ce que la simplification a retiré sans en garder le tracé : compté et motivé, jamais passé sous silence. */
/** Fait extérieur à la carte, apporté par l'étudiant avec sa source. Seul moyen de dessiner un flux, une date, un zonage ou un conflit. */
export interface Apport { id: string; nature: string; texte: string; source: string; item: string }
export interface Omission { cat: string; motif: string; n: number }
export interface Interpretation {
  title: string; problematique: string; parts: LegendPart[]; items: LegendItem[];
  observations: Observation[]; uncertainties: string[]; situation: string;
  plan: { title: string; points: string[] }[]; vocabulary: { term: string; def: string }[]; questions: { q: string; a: string }[]; errors: string[];
}
export interface Project {
  v: 2; W: number; H: number; doc: DocType; docConf: number; mode: Mode; place: string; subject: string;
  features: Feature[]; interp: Interpretation; geo: Georef | null; scaleM: { mPerPx: number; source: string } | null;
  north: { deg: number; source: string } | null; source: string; author: string; style: 'net' | 'crayon'; created: string; omissions?: Omission[];
  niveau?: 1 | 2; apports?: Apport[]; manque?: { theme: string; absent: string; docs: string }[];
}
/** Sortie du réseau, ramenée sur une grille régulière. */
export interface Grid { w: number; h: number; k: number; surf: Float32Array[]; line: Float32Array[] }
