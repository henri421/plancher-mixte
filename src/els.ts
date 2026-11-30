/**
 * Etats limites de service (ELS) de la poutre mixte isostatique, EN 1994-1-1 :
 * section non fissuree (moment positif), beton au-dessus des nervures seulement
 * pour une dalle sur bac. Fleches sous charge uniforme, section homogeneisee.
 *
 * Unites : charges en kN/m, longueurs en mm, modules en MPa, fleches en mm,
 * frequence en Hz. Une charge de 1 kN/m vaut 1 N/mm : les valeurs numeriques
 * sont directement utilisables dans la formule de fleche.
 */

import { profilCatalogue, proprietes } from 'sections-ec3';
import { beton, largeurEfficace, type DonneesPoutreMixte, type ValeurSourcee } from './mixte';

const MM_PAR_M = 1000;
/** Constante de la formule approchee de frequence, f = 18 / sqrt(delta) (delta en mm). */
const FORMULE_FREQUENCE = 18;

/** Module d'elasticite de l'acier E_a (MPa), EN 1993-1-1 §3.2.6. */
const EA: ValeurSourcee = { valeur: 210_000, source: 'EN 1993-1-1 §3.2.6' };

/** Coefficient psi_L des charges permanentes, EN 1994-1-1 §5.4.2.2(2). */
const PSI_L_PERMANENT: ValeurSourcee = {
  valeur: 1.1,
  source: 'EN 1994-1-1 §5.4.2.2(2), charges permanentes',
};

/**
 * Coefficient d'equivalence n = E_a / E_cm (1 + psi_L phi). Les defauts phi = 0
 * et psi_L = 0 donnent le court terme ; psi_L = 1,1 et phi = phi_t donnent le
 * long terme des charges permanentes. Un phi negatif (fluage) est refuse.
 */
export function coefficientEquivalence(
  d: DonneesPoutreMixte,
  opts: { phi?: number; psiL?: number } = {},
): number {
  const phi = opts.phi ?? 0;
  const psiL = opts.psiL ?? 0;
  if (!Number.isFinite(phi) || phi < 0) {
    throw new Error(`Le coefficient de fluage phi doit être un nombre positif ou nul (reçu : ${phi}).`);
  }
  return (EA.valeur / beton(d).Ecm) * (1 + psiL * phi);
}

/**
 * Inertie homogeneisee de la section non fissuree, en mm4, et position de son
 * centre de gravite y_G depuis le haut de la dalle, en mm.
 *
 * Le beton comprime a une hauteur h_c (au-dessus des nervures pour un bac) et
 * une largeur efficace b_eff / n, centree a h_c / 2 ; l'acier garde son aire A
 * et son inertie I_y, centre a h_c + h_p + h / 2 (h_p = 0 en dalle pleine).
 * n <= 0 est refuse.
 */
export function inertieHomogeneisee(d: DonneesPoutreMixte, n: number): { yG: number; I: number } {
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`Le coefficient d'équivalence n doit être un nombre strictement positif (reçu : ${n}).`);
  }
  const profil = profilCatalogue(d.profil);
  const prop = proprietes(profil);
  const bEff = largeurEfficace(d);
  const hc = d.dalle.hc;
  const hp = d.dalle.type === 'bac' ? d.dalle.hp : 0;
  const yS = hc + hp + profil.h / 2; // centre de gravite de l'acier, depuis le haut de la dalle
  const AcSurN = (bEff * hc) / n;
  const yG = (prop.A * yS + AcSurN * (hc / 2)) / (prop.A + AcSurN);
  const I =
    prop.Iy +
    prop.A * (yS - yG) ** 2 +
    (bEff / n) * hc ** 3 / 12 +
    AcSurN * (yG - hc / 2) ** 2;
  return { yG, I };
}

/** Resultats ELS : coefficients, inerties (mm4), fleches (mm), rapport L/delta et frequence (Hz). */
export interface ResultatEls {
  n0: number;
  nL: number;
  I0: number;
  IL: number;
  deltaA: number;
  deltaG: number;
  deltaQ: number;
  deltaTotal: number;
  rapport: number;
  deltaFrequence: number;
  frequence: number;
}

/** Charge uniforme en kN/m : refuse les valeurs negatives, en nommant la charge. */
function chargePositive(valeur: number, nom: string): number {
  if (!Number.isFinite(valeur) || valeur < 0) {
    throw new Error(`La charge ${nom} doit être un nombre positif ou nul (kN/m).`);
  }
  return valeur;
}

/**
 * Fleches et frequence propre de la poutre isostatique sous charge uniforme.
 *
 * Construction non etayee : g_A sur l'acier seul (I_a) ; ensuite g sur la
 * section mixte a long terme (n_L) et q sur la section mixte a court terme
 * (n_0). delta(q, I) = 5 q L^4 / (384 E_a I). La frequence propre est
 * approximee par f = 18 / sqrt(delta) avec la fleche sous g_A + g sur la
 * section a court terme.
 */
export function verifierEls(
  d: DonneesPoutreMixte,
  c: { gA: number; g: number; q: number; phi: number },
): ResultatEls {
  const gA = chargePositive(c.gA, 'g_A');
  const g = chargePositive(c.g, 'g');
  const q = chargePositive(c.q, 'q');
  if (!Number.isFinite(c.phi) || c.phi < 0) {
    throw new Error(`Le coefficient de fluage phi doit être un nombre positif ou nul (reçu : ${c.phi}).`);
  }
  const n0 = coefficientEquivalence(d);
  const nL = coefficientEquivalence(d, { phi: c.phi, psiL: PSI_L_PERMANENT.valeur });
  const i0 = inertieHomogeneisee(d, n0);
  const iL = inertieHomogeneisee(d, nL);
  const Ia = proprietes(profilCatalogue(d.profil)).Iy;
  const L = d.portee * MM_PAR_M;
  const fleche = (charge: number, I: number) => (5 * charge * L ** 4) / (384 * EA.valeur * I);
  const deltaA = gA === 0 ? 0 : fleche(gA, Ia);
  const deltaG = fleche(g, iL.I);
  const deltaQ = fleche(q, i0.I);
  const deltaTotal = deltaA + deltaG + deltaQ;
  const deltaFrequence = fleche(gA + g, i0.I);
  return {
    n0,
    nL,
    I0: i0.I,
    IL: iL.I,
    deltaA,
    deltaG,
    deltaQ,
    deltaTotal,
    rapport: L / deltaTotal,
    deltaFrequence,
    frequence: FORMULE_FREQUENCE / Math.sqrt(deltaFrequence),
  };
}
