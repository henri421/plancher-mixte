/**
 * plancher-mixte : assemblage des verifications de la poutre mixte pour
 * l'application (EN 1990, EN 1991-1-1, EN 1994-1-1).
 *
 * Unites : charges surfaciques en kPa, charges lineiques et efforts en kN/m,
 * kN, moments en kN.m ; longueurs (portee, entraxe) en m, comme la saisie.
 * Aucune verification n'est recodee ici : chaque sous-resultat est celui de la
 * fonction du noyau (mixte, construction, els) appelee directement.
 */

import { acier, cisaillementLongitudinal, largeurEfficace, momentPlastique, momentResistant, resistanceGoujon, tranchantPlastique, type DonneesPoutreMixte, type ResultatCisaillement, type ResultatGoujon, type ResultatMomentPlastique, type ResultatMomentResistant, type ValeurSourcee } from './mixte';
import { verifierEls, type ResultatEls } from './els';
import { phaseConstruction, type ResultatConstruction } from './construction';

/** Constantes de l'application, chacune avec sa source. */
export const CONSTANTES_PLANCHER: {
  gammaG: ValeurSourcee;
  gammaQ: ValeurSourcee;
  poidsAcier: ValeurSourcee;
} = {
  gammaG: { valeur: 1.35, source: 'EN 1990 tableau A1.2(B), valeur recommandée de γ_G (action permanente défavorable)' },
  gammaQ: { valeur: 1.5, source: 'EN 1990 tableau A1.2(B), valeur recommandée de γ_Q (action variable)' },
  poidsAcier: { valeur: 78.5, source: 'EN 1991-1-1 annexe A, poids volumique de l’acier' },
};

/** Charges saisies : surfaciques (kPa), sauf phi (fluage), etaye, maintenu et L_LT (m). */
export interface ChargesPlancher {
  gDalle: number; // kPa : poids de la dalle (beton frais puis durci)
  gFinitions: number; // kPa : permanentes posees apres prise
  q: number; // kPa : exploitation
  qConstruction: number; // kPa : charge de construction sur le beton frais
  phi: number; // fluage
  etaye: boolean; // construction etayee
  maintenu: boolean; // semelle superieure maintenue pendant le betonnage
  LLT?: number; // m, distance entre maintiens (defaut : portee)
}

export interface ResultatPlancher {
  charges: { ga: number; gA: number; g: number; q: number; qEd: number };
  beff: number;
  plastique: ResultatMomentPlastique;
  goujon: ResultatGoujon;
  moment: ResultatMomentResistant;
  VplRd: number;
  MEd: number;
  VEd: number;
  tauxFlexion: number;
  tauxTranchant: number;
  cisaillement: ResultatCisaillement;
  construction: ResultatConstruction | null;
  els: ResultatEls;
  verifie: boolean;
}

/** Charge surfacique positive ou nulle ; le message nomme la charge. */
function chargeSurfacique(valeur: number, nom: string): number {
  if (!Number.isFinite(valeur) || valeur < 0) {
    throw new Error(`La charge ${nom} doit être un nombre positif ou nul (kPa, reçue : ${valeur}).`);
  }
  return valeur;
}

/**
 * Verification complete d'une poutre mixte isostatique sous charge repartie.
 *
 * Charges lineiques : g_a = A 10^-6 gamma_a (acier seul, kN/m) ; g_A = g_dalle e
 * + g_a ; g = g_finitions e ; q = q e. Combinaison ELU mixte (EN 1990 eq. 6.10) :
 * q_Ed = gamma_G (g_A + g) + gamma_Q q ; M_Ed = q_Ed L^2 / 8, V_Ed = q_Ed L / 2.
 *
 * Construction non etayee : acier seul sous 1,35 g_A + 1,5 q_c e (phaseConstruction).
 * Construction etayee : pas de phase acier seul (null) ; l'etai reprend la
 * construction, et tout le permanent (g_A + g) agit sur la section mixte.
 *
 * ELS : non etayee, g_A sur l'acier seul, g a long terme, q a court terme
 * (verifierEls). Verdict : flexion et tranchant <= 1, connexion suffisante,
 * bielle non ecrasee, et construction verifiee si non etayee.
 */
export function verifierPlancher(d: DonneesPoutreMixte, c: ChargesPlancher): ResultatPlancher {
  const gDalle = chargeSurfacique(c.gDalle, 'g_dalle (poids de la dalle)');
  const gFinitions = chargeSurfacique(c.gFinitions, 'g_finitions');
  const q = chargeSurfacique(c.q, 'q (exploitation)');
  const qConstruction = chargeSurfacique(c.qConstruction, 'q_c (construction)');
  if (!Number.isFinite(c.phi) || c.phi < 0) {
    throw new Error(`Le coefficient de fluage phi doit être un nombre positif ou nul (reçu : ${c.phi}).`);
  }
  const e = d.entraxe;
  const L = d.portee;
  const a = acier(d);
  const ga = (a.A * 1e-6) * CONSTANTES_PLANCHER.poidsAcier.valeur;
  const gA = gDalle * e + ga;
  const g = gFinitions * e;
  const qLin = q * e;
  const qEd = CONSTANTES_PLANCHER.gammaG.valeur * (gA + g) + CONSTANTES_PLANCHER.gammaQ.valeur * qLin;

  const MEd = (qEd * L * L) / 8;
  const VEd = (qEd * L) / 2;

  const beff = largeurEfficace(d);
  const plastique = momentPlastique(d);
  const goujon = resistanceGoujon(d);
  const moment = momentResistant(d);
  const VplRd = tranchantPlastique(d);
  const tauxFlexion = MEd / moment.MRd;
  const tauxTranchant = VEd / VplRd;
  const cisaillement = cisaillementLongitudinal(d);

  const construction = c.etaye
    ? null
    : phaseConstruction(d, {
      q: CONSTANTES_PLANCHER.gammaG.valeur * gA + CONSTANTES_PLANCHER.gammaQ.valeur * qConstruction * e,
      maintenu: c.maintenu,
      LLT: c.LLT,
    });

  const els = c.etaye
    ? verifierEls(d, { gA: 0, g: gA + g, q: qLin, phi: c.phi })
    : verifierEls(d, { gA, g, q: qLin, phi: c.phi });

  const verifie = tauxFlexion <= 1 && tauxTranchant <= 1 && moment.connexionSuffisante
    && cisaillement.ecrasementOk && (construction === null || construction.verifie);

  return {
    charges: { ga, gA, g, q: qLin, qEd },
    beff,
    plastique,
    goujon,
    moment,
    VplRd,
    MEd,
    VEd,
    tauxFlexion,
    tauxTranchant,
    cisaillement,
    construction,
    els,
    verifie,
  };
}
