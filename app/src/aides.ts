/**
 * Textes des infobulles d'aide des champs (aedificium-ui, `brancherAides`). PUR.
 *
 * Cle : le `data-champ` (ou `data-role`) d'un champ de la page. Texte [francais, anglais],
 * lu au rendu dans la langue courante. Une clause n'est citee que si elle est sure.
 */

import { langueCourante } from 'aedificium-ui';

const AIDES: Record<string, [string, string]> = {
  profil: ['Profil en I laminé du catalogue sections-ec3 (IPE, HEA, HEB…).', 'Rolled I-section from the sections-ec3 catalogue (IPE, HEA, HEB…).'],
  nuance: ['Nuance d’acier du profil, de S235 à S460.', 'Steel grade of the section, from S235 to S460.'],
  portee: ['Portée L de la poutre, isostatique, en mètres.', 'Span L of the simply supported beam, in metres.'],
  entraxe: ['Distance entre axes des poutres : la largeur de dalle qu’une poutre reprend.', 'Spacing between beam axes: the slab width carried by one beam.'],
  typeDalle: ['Dalle pleine, ou dalle sur bac collaborant à nervures perpendiculaires à la poutre.', 'Solid slab, or slab on profiled steel sheeting with ribs perpendicular to the beam.'],
  hc: ['Épaisseur de béton au-dessus de la dalle (pleine) ou des nervures (bac), en mm.', 'Concrete thickness above the slab (solid) or above the ribs (profiled sheeting), in mm.'],
  hp: ['Hauteur des nervures du bac, en mm.', 'Height of the sheeting ribs, in mm.'],
  b0: ['Largeur moyenne d’une nervure du bac, en mm.', 'Average width of a sheeting rib, in mm.'],
  t: ['Épaisseur de la tôle du bac, en mm.', 'Thickness of the sheeting, in mm.'],
  nr: ['Nombre de goujons par nervure du bac : 1 ou 2.', 'Number of studs per rib of the sheeting: 1 or 2.'],
  fck: ['Résistance caractéristique du béton sur cylindre, en MPa (C25/30 : 25).', 'Characteristic cylinder strength of concrete, in MPa (C25/30: 25).'],
  d: ['Diamètre du goujon à tête soudé, en mm.', 'Diameter of the welded headed stud, in mm.'],
  hsc: ['Hauteur du goujon après soudage, en mm ; h_sc / d ≥ 3 requis par le noyau.', 'Stud height after welding, in mm; h_sc / d ≥ 3 required by the core.'],
  fu: ['Résistance ultime du matériau du goujon, en MPa.', 'Ultimate strength of the stud material, in MPa.'],
  nDemiPortee: ['Nombre de goujons entre l’appui et la section critique, par file.', 'Number of studs between the support and the critical section, per row.'],
  gDalle: ['Poids propre du béton frais puis durci, en kPa, tôle comprise le cas échéant.', 'Self-weight of the fresh then hardened concrete, in kPa, sheeting included if any.'],
  gFinitions: ['Charges permanentes posées après la prise du béton (revêtement, cloisons), en kPa.', 'Permanent loads applied after the concrete has set (finishes, partitions), in kPa.'],
  q: ['Charge d’exploitation, en kPa, sur la dalle.', 'Imposed load on the slab, in kPa.'],
  qConstruction: ['Charge de construction sur le béton frais (ouvriers, matériel), en kPa.', 'Construction load on the fresh concrete (workers, equipment), in kPa.'],
  phi: ['Coefficient de fluage du béton, pour l’ELS à long terme.', 'Creep coefficient of concrete, for the long-term SLS.'],
  etaye: ['Construction étayée : l’étai reprend la charge du béton frais, l’acier seul n’est pas vérifié.', 'Propped construction: the props carry the fresh concrete, the steel alone is not checked.'],
  maintenu: ['Semelle supérieure maintenue latéralement pendant le bétonnage : pas de déversement en phase de construction.', 'Top flange restrained laterally during casting: no lateral-torsional buckling in the construction stage.'],
  LLT: ['Distance entre maintiens latéraux de la semelle supérieure, en m. Vide : la portée.', 'Distance between lateral restraints of the top flange, in m. Empty: the span.'],
};

/** Texte de l'aide d'une cle, dans la langue courante ; `undefined` si la cle n'a pas d'aide. */
export function aide(cle: string): string | undefined {
  const a = AIDES[cle];
  return a ? a[langueCourante() === 'en' ? 1 : 0] : undefined;
}

/** Toutes les cles qui ont une aide. */
export const CLES_AIDE: readonly string[] = Object.keys(AIDES);
