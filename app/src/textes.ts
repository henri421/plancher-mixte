/**
 * Les textes affiches, en francais et en anglais. PUR. Aucun texte ne se lit au chargement d'un module :
 * toujours `textes()` ou `phrase()` au moment du rendu. Indices en notation (`M_pl,Rd`).
 */

import { langueCourante, traducteur, type RegleDePhrase } from 'aedificium-ui';

const FR = {
  messages: {
    rienAExporter: 'Aucun calcul valide à exporter : corriger la saisie.',
    nouvelleVersion: 'Une nouvelle version est disponible. Recharger maintenant ?',
  },
  refus: {
    nombre: (champ: string, brut: string) => `Le champ « ${champ} » n’est pas un nombre lisible (« ${brut} »).`,
    profil: (p: string) => `Le profil « ${p} » n’est pas un profil en I laminé du catalogue.`,
    nuance: (n: string) => `La nuance « ${n} » n’est pas admise (S235 à S460).`,
    format: (recu: string, attendu: string) => `Format de fichier inconnu (« ${recu} ») : attendu « ${attendu} ».`,
    champs: {
      portee: 'Portée L (m)', entraxe: 'Entraxe (m)', hc: 'h_c (mm)', hp: 'h_p (mm)', b0: 'b_0 (mm)', t: 't (mm)', nr: 'n_r',
      fck: 'f_ck (MPa)', d: 'Diamètre du goujon d (mm)', hsc: 'Hauteur du goujon h_sc (mm)', fu: 'f_u du goujon (MPa)',
      nDemiPortee: 'Goujons par demi-portée', gDalle: 'Poids de la dalle (kPa)', gFinitions: 'Charges permanentes (kPa)',
      q: 'Exploitation q (kPa)', qConstruction: 'Charge de construction (kPa)', phi: 'Fluage φ', LLT: 'Distance entre maintiens L_LT (m)',
    },
  },
  page: { elementAbsent: (s: string) => `Élément de page absent : ${s}.` },
  vues: { coupe: 'Coupe', ELS: 'ELS' },
  dessin: {
    aria: 'Coupe de la poutre mixte',
    beff: 'b_eff', hc: 'h_c', h: 'h', dalle: 'Dalle', profil: 'Profil',
    axe: 'Axe neutre plastique', plastique: 'Contraintes plastiques', elastique: 'Contraintes élastiques (ELS)',
    fcd: '0,85 f_cd', fyd: 'f_yd', n0: 'n_0',
  },
  vue: {
    nonCalculable: 'non calculable',
    gouvernant: 'gouvernant',
    flexion: 'Flexion', tranchant: 'Tranchant', connexion: 'Connexion', cisaillement: 'Cisaillement longitudinal',
    construction: 'Construction (acier seul)', els: 'ELS', elu: 'ELU', alertes: 'Alertes', hypotheses: 'Hypothèses',
    coefficients: 'Coefficients et sources',
    flexionCorps: (m: string, r: string, t: string) => `M_Ed = ${m} kN·m ; M_Rd = ${r} kN·m ; taux ${t}.`,
    tranchantCorps: (v: string, r: string, t: string) => `V_Ed = ${v} kN ; V_pl,Rd = ${r} kN ; taux ${t}.`,
    connexionCorps: (e: string, m: string) => `η = ${e} ≥ η_min = ${m}.`,
    connexionNon: (e: string, m: string) => `η = ${e} < η_min = ${m} : connexion insuffisante.`,
    cisaillementCorps: (v: string, m: string) => `v_Ed = ${v} MPa ≤ v_Rd,max = ${m} MPa.`,
    cisaillementNon: (v: string, m: string) => `v_Ed = ${v} MPa > v_Rd,max = ${m} MPa : bielle écrasée.`,
    constructionCorps: (m: string, b: string, t: string) => `M_Ed = ${m} kN·m ; M_b,Rd = ${b} kN·m ; taux ${t}.`,
    constructionEtayee: 'Construction étayée : pas de phase acier seul.',
    elsCorps: (d: string, r: string, n0: string) => `δ_tot = ${d} mm ; L/δ = ${r} ; n_0 = ${n0}.`,
    elsConstat: 'Constat : aucune limite de flèche n’est saisie ; le projet fixe la valeur admissible.',
    lisibilite: 'Tous les contrôles sont satisfaits.',
    nonSatisfait: 'Au moins un contrôle n’est pas satisfait.',
  },
  note: {
    titreEntrees: 'Données',
    element: 'Poutre mixte',
    legende: (v: string) => `Coupe à l’échelle : ${v}.`,
    titreCharges: 'Charges',
    titreChargesLineiques: 'Charges linéiques',
    libelles: { nuance: 'Nuance', etaye: 'Construction étayée', maintien: 'Semelle supérieure maintenue', oui: 'oui', non: 'non', ga: 'acier seul', gA: 'dalle fraîche et acier', g: 'permanentes sur section mixte', q: 'exploitation sur section mixte', qEd: 'combinaison ELU' },
    titreCalculs: 'Vérifications à l’ELU',
    titreConstruction: 'Phase de construction (acier seul)',
    titreService: 'Vérifications à l’ELS',
    clauses: { plastique: 'EN 1994-1-1, 6.2.1.2', goujon: 'EN 1994-1-1, 6.6.3.1', connexion: 'EN 1994-1-1, 6.6.1.2', cisaillement: 'EN 1994-1-1, 6.6.2.1', tranchant: 'EN 1993-1-1, 6.2.6', construction: 'EN 1993-1-1, 6.3.2' },
    hypotheses: [
      'Poutre mixte isostatique sous charge uniforme, portée L, entraxe e ; les charges linéiques sont les charges surfaciques × e.',
      'Section mixte à connexion partielle, dalle pleine ou sur bac à nervures perpendiculaires à la poutre ; goujons à tête soudés.',
      'Largeur efficace b_eff calculée par le noyau (EN 1994-1-1, 5.4.1.2) ; béton comprimé en bloc rectangulaire de 0,85 f_cd.',
      'Combinaison ELU mixte : 1,35 (g_A + g) + 1,5 q ; en construction non étayée, 1,35 g_A + 1,5 q_c sur l’acier seul.',
      'ELS : g_A sur l’acier seul, g à long terme (coefficient de fluage φ), q à court terme ; fléchissement sans fissuration du béton.',
      'Non traités : connexion non linéaire, poutre non isostatique, ferraillage de la dalle, poinçonnement, vibrations, fluage au-delà du coefficient φ saisi.',
    ],
    combinaisons: 'Combinaisons : EN 1990, équation 6.10 pour les actions permanentes et variables ; coefficients recommandés.',
    coefficients: 'Coefficients',
    verdicts: 'Verdicts',
  },
};

export type Textes = typeof FR;

const EN: Textes = {
  messages: {
    rienAExporter: 'No valid calculation to export: correct the input.',
    nouvelleVersion: 'A new version is available. Reload now?',
  },
  refus: {
    nombre: (champ: string, brut: string) => `The field “${champ}” is not a readable number (“${brut}”).`,
    profil: (p: string) => `The profile “${p}” is not a rolled I-section in the catalogue.`,
    nuance: (n: string) => `The grade “${n}” is not allowed (S235 to S460).`,
    format: (recu: string, attendu: string) => `Unknown file format (“${recu}”): expected “${attendu}”.`,
    champs: {
      portee: 'Span L (m)', entraxe: 'Spacing (m)', hc: 'h_c (mm)', hp: 'h_p (mm)', b0: 'b_0 (mm)', t: 't (mm)', nr: 'n_r',
      fck: 'f_ck (MPa)', d: 'Stud diameter d (mm)', hsc: 'Stud height h_sc (mm)', fu: 'Stud f_u (MPa)',
      nDemiPortee: 'Studs per half-span', gDalle: 'Slab self-weight (kPa)', gFinitions: 'Superimposed dead load (kPa)',
      q: 'Imposed load q (kPa)', qConstruction: 'Construction load (kPa)', phi: 'Creep φ', LLT: 'Lateral restraint spacing L_LT (m)',
    },
  },
  page: { elementAbsent: (s: string) => `Missing page element: ${s}.` },
  vues: { coupe: 'Section', ELS: 'SLS' },
  dessin: {
    aria: 'Composite beam section',
    beff: 'b_eff', hc: 'h_c', h: 'h', dalle: 'Slab', profil: 'Steel section',
    axe: 'Plastic neutral axis', plastique: 'Plastic stresses', elastique: 'Elastic stresses (SLS)',
    fcd: '0.85 f_cd', fyd: 'f_yd', n0: 'n_0',
  },
  vue: {
    nonCalculable: 'not computable',
    gouvernant: 'governing',
    flexion: 'Bending', tranchant: 'Shear', connexion: 'Shear connection', cisaillement: 'Longitudinal shear',
    construction: 'Construction (steel alone)', els: 'SLS', elu: 'ULS', alertes: 'Warnings', hypotheses: 'Assumptions',
    coefficients: 'Factors and sources',
    flexionCorps: (m: string, r: string, t: string) => `M_Ed = ${m} kN·m; M_Rd = ${r} kN·m; ratio ${t}.`,
    tranchantCorps: (v: string, r: string, t: string) => `V_Ed = ${v} kN; V_pl,Rd = ${r} kN; ratio ${t}.`,
    connexionCorps: (e: string, m: string) => `η = ${e} ≥ η_min = ${m}.`,
    connexionNon: (e: string, m: string) => `η = ${e} < η_min = ${m}: insufficient connection.`,
    cisaillementCorps: (v: string, m: string) => `v_Ed = ${v} MPa ≤ v_Rd,max = ${m} MPa.`,
    cisaillementNon: (v: string, m: string) => `v_Ed = ${v} MPa > v_Rd,max = ${m} MPa: concrete strut crushed.`,
    constructionCorps: (m: string, b: string, t: string) => `M_Ed = ${m} kN·m; M_b,Rd = ${b} kN·m; ratio ${t}.`,
    constructionEtayee: 'Propped construction: no steel-alone phase.',
    elsCorps: (d: string, r: string, n0: string) => `δ_tot = ${d} mm; L/δ = ${r}; n_0 = ${n0}.`,
    elsConstat: 'Finding: no deflection limit is entered; the project sets the allowable value.',
    lisibilite: 'All checks are satisfied.',
    nonSatisfait: 'At least one check is not satisfied.',
  },
  note: {
    titreEntrees: 'Input',
    element: 'Composite beam',
    legende: (v: string) => `Section to scale: ${v}.`,
    titreCharges: 'Loads',
    titreChargesLineiques: 'Line loads',
    libelles: { nuance: 'Grade', etaye: 'Propped construction', maintien: 'Top flange restrained', oui: 'yes', non: 'no', ga: 'steel alone', gA: 'fresh slab and steel', g: 'superimposed dead load, composite section', q: 'imposed load, composite section', qEd: 'ULS combination' },
    titreCalculs: 'ULS checks',
    titreConstruction: 'Construction stage (steel alone)',
    titreService: 'SLS checks',
    clauses: { plastique: 'EN 1994-1-1, 6.2.1.2', goujon: 'EN 1994-1-1, 6.6.3.1', connexion: 'EN 1994-1-1, 6.6.1.2', cisaillement: 'EN 1994-1-1, 6.6.2.1', tranchant: 'EN 1993-1-1, 6.2.6', construction: 'EN 1993-1-1, 6.3.2' },
    hypotheses: [
      'Simply supported composite beam under uniform load, span L, spacing e; line loads are surface loads × e.',
      'Partial shear connection, solid slab or slab on profiled sheeting with ribs perpendicular to the beam; welded headed studs.',
      'Effective width b_eff computed by the core (EN 1994-1-1, 5.4.1.2); concrete in compression as a rectangular block of 0.85 f_cd.',
      'Composite ULS combination: 1.35 (g_A + g) + 1.5 q; unpropped construction: 1.35 g_A + 1.5 q_c on the steel section alone.',
      'SLS: g_A on the steel section alone, g long term (creep coefficient φ), q short term; uncracked concrete.',
      'Not covered: non-linear connection, non-isostatic beam, slab reinforcement, punching, vibrations, creep beyond the entered coefficient φ.',
    ],
    combinaisons: 'Combinations: EN 1990, equation 6.10 for permanent and variable actions; recommended factors.',
    coefficients: 'Factors',
    verdicts: 'Verdicts',
  },
};

export function textes(): Textes {
  return langueCourante() === 'en' ? EN : FR;
}

/** Phrases du noyau (refus, alertes) traduites en anglais. */
const EXACTES: Record<string, string> = {
  'Le coefficient de fluage phi doit être un nombre positif ou nul.': 'The creep coefficient phi must be zero or positive.',
};
const REGLES: RegleDePhrase[] = [
  [/^La charge (.+) doit être un nombre positif ou nul \(kPa, reçue : (.+)\)\.$/, (_m, c, v) => `The load ${c} must be zero or positive (kPa, received: ${v}).`],
  [/^La portée L doit être strictement positive/, () => 'The span L must be strictly positive.'],
];
export const phrase = traducteur(EXACTES, REGLES);
