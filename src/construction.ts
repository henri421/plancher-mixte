/**
 * Phase de construction (acier seul, construction non etayee) et interaction
 * moment-tranchant de la section mixte, EN 1994-1-1.
 *
 * Unites : longueurs en mm (portee et L_LT en m, comme la saisie), moments en
 * kN.m, efforts en kN, contraintes en MPa. Les coefficients viennent de
 * COEFFICIENTS (src/mixte.ts) ; ceux de l'acier sont resolus par sections-ec3.
 */

import { deversement, ec3Recommande, materiau, proprietes } from 'sections-ec3';
import {
  acier,
  beton,
  COEFFICIENTS,
  exigerPositif,
  largeurEfficace,
  MM_PAR_M,
  momentPlastique,
  N_MM_PAR_KNM,
  N_PAR_KN,
  tranchantPlastique,
  type DonneesPoutreMixte,
} from './mixte';

export interface ResultatConstruction {
  /** Moment flechissant ELU du beton frais, q L^2 / 8 (kN.m). */
  MEd: number;
  /** Effort tranchant ELU du beton frais, q L / 2 (kN). */
  VEd: number;
  /** Moment plastique de l'acier seul, W_pl f_y / gamma_M0 (kN.m). */
  MplaRd: number;
  /** Effort tranchant plastique de l'acier seul (kN). */
  VplRd: number;
  /** Moment critique de deversement (kN.m) ; null si maintenu ou si le deversement est ecarte. */
  Mcr: number | null;
  /** Coefficient de reduction pour le deversement ; 1 si maintenu ou si le deversement est ecarte. */
  chiLT: number;
  /** Moment resistant de la poutre seule (kN.m) : M_pl,a,Rd si maintenu. */
  MbRd: number;
  /** M_Ed / M_b,Rd. */
  tauxFlexion: number;
  /** V_Ed / V_pl,a,Rd. */
  tauxTranchant: number;
  /** Les deux taux sont au plus egaux a 1. */
  verifie: boolean;
}

/**
 * Poutre en acier seul sous le beton frais, construction non etayee : la charge
 * de construction est reprise par l'acier seul. M_Ed = q L^2 / 8 et
 * V_Ed = q L / 2 (poutre isostatique, charge repartie) ; M_pl,a,Rd = W_pl f_y /
 * gamma_M0 et V_pl,a,Rd = tranchantPlastique(d).
 *
 * Deversement : si la semelle superieure n'est pas maintenue, la resistance est
 * M_b,Rd calculee par sections-ec3 (EN 1993-1-1 §6.3.2) sur la longueur L_LT
 * entre maintiens, avec une charge repartie appliquee a la semelle superieure
 * (le beton frais). M_cr : ENV 1993-1-1 annexe F via sections-ec3.
 *
 * @param c.q charge ELU lineique sur l'acier seul (kN/m), positive ou nulle.
 * @param c.maintenu semelle superieure maintenue lateralement en continu.
 * @param c.LLT distance entre maintiens lateraux (m), dans ]0 ; portee] ;
 *   par defaut la portee.
 */
export function phaseConstruction(
  d: DonneesPoutreMixte,
  c: { q: number; maintenu: boolean; LLT?: number },
): ResultatConstruction {
  if (!Number.isFinite(c.q) || c.q < 0) {
    throw new Error(`La charge q doit être un nombre positif ou nul (reçu : ${c.q} kN/m).`);
  }
  const L = exigerPositif(d.portee, 'La portée L', 'm');
  const LLT = c.LLT ?? L;
  if (!Number.isFinite(LLT) || LLT <= 0 || LLT > L) {
    throw new Error(`La distance entre maintiens L_LT doit être dans ]0 ; ${L}] m (reçue : ${LLT} m).`);
  }
  const a = acier(d);
  const MEd = (c.q * L * L) / 8;
  const VEd = (c.q * L) / 2;
  const MplaRd = (a.Wpl * a.fyd) / N_MM_PAR_KNM;
  const VplRd = tranchantPlastique(d);
  const tauxTranchant = VEd / VplRd;

  if (c.maintenu) {
    const tauxFlexion = MEd / MplaRd;
    return {
      MEd,
      VEd,
      MplaRd,
      VplRd,
      Mcr: null,
      chiLT: 1,
      MbRd: MplaRd,
      tauxFlexion,
      tauxTranchant,
      verifie: tauxFlexion <= 1 && tauxTranchant <= 1,
    };
  }

  const r = deversement(
    a.profil,
    materiau(d.nuance, a.profil),
    proprietes(a.profil),
    a.Wpl,
    MEd, // kN.m, comme M_cr dans sections-ec3 (dispense du 6.3.2.2(4) comparee en kN.m)
    false,
    LLT * MM_PAR_M,
    { type: 'repartie' },
    'semelle-superieure',
    null,
    ec3Recommande(),
  );
  const Mcr = r.M_cr === null ? null : r.M_cr.M_cr;
  // Deversement ecarte (§6.3.2.2(4)) : M_b,Rd n'est pas fourni, la resistance
  // plastique s'applique.
  const MbRd = r.Mb_Rd ?? MplaRd;
  const tauxFlexion = MEd / MbRd;
  return {
    MEd,
    VEd,
    MplaRd,
    VplRd,
    Mcr,
    chiLT: r.chi_LT,
    MbRd,
    tauxFlexion,
    tauxTranchant,
    verifie: tauxFlexion <= 1 && tauxTranchant <= 1,
  };
}

/**
 * Interaction moment-tranchant de la section mixte en connexion complete,
 * EN 1994-1-1 §6.2.2.4. L'effort tranchant de calcul reduit la resistance de
 * l'acier en traction : rho = (2 V_Ed / V_pl,a,Rd - 1)^2 au-dela de
 * 0,5 V_pl,a,Rd, nul en dessous. La resistance reduite de l'acier,
 * N_a = f_yd (A - rho A_v) avec A_v l'aire de cisaillement de
 * tranchantPlastique centree sur l'acier, s'equilibre avec le bloc de
 * compression du beton 0,85 f_cd b_eff x ; d'ou
 * M_pl,Rd,V = N_a (h_c + h_p + h/2 - x/2).
 *
 * Le domaine traite est celui ou l'axe neutre reste dans la dalle : au-dela,
 * une Error est levee (interaction non couverte par cette etape). Pour
 * V_Ed <= 0,5 V_pl,a,Rd, M_pl,Rd,V = M_pl,Rd sans condition sur l'axe neutre.
 */
export function momentPlastiqueSousTranchant(
  d: DonneesPoutreMixte,
  VEdSigne: number,
): { rho: number; MplRdV: number; position: 'dalle' | 'semelle' | 'ame' } {
  const VEd = Math.abs(VEdSigne);
  const Vpl = tranchantPlastique(d);
  if (!Number.isFinite(VEd) || VEd > Vpl) {
    throw new Error(
      `L'effort tranchant V_Ed doit être un nombre fini ne dépassant pas V_pl = ${Vpl.toFixed(2)} kN (reçu : ${VEd} kN).`,
    );
  }
  if (VEd <= 0.5 * Vpl) {
    const pl = momentPlastique(d);
    return { rho: 0, MplRdV: pl.MplRd, position: pl.position };
  }

  const a = acier(d);
  const c = beton(d);
  const hc = exigerPositif(d.dalle.hc, "L'épaisseur de dalle h_c", 'mm');
  const hp = d.dalle.type === 'bac' ? d.dalle.hp : 0;
  const bEff = largeurEfficace(d);
  const { h, b, tw, tf, r } = a.profil;

  const rho = (2 * VEd / Vpl - 1) ** 2;
  const Av = a.A - 2 * b * tf + (tw + 2 * r) * tf; // mm2, EN 1993-1-1 §6.2.6(3)
  const Na = a.fyd * (a.A - rho * Av); // N
  const NcMax = COEFFICIENTS.alphaCompression.valeur * c.fcd * bEff * hc; // N
  if (Na > NcMax) {
    throw new Error(
      `interaction M-V : axe neutre hors de la dalle, non traité (N_a = ${(Na / N_PAR_KN).toFixed(1)} kN > N_c,max = ${(NcMax / N_PAR_KN).toFixed(1)} kN).`,
    );
  }
  const x = Na / (COEFFICIENTS.alphaCompression.valeur * c.fcd * bEff); // mm
  const MplRdV = (Na * (hc + hp + h / 2 - x / 2)) / N_MM_PAR_KNM;

  return { rho, MplRdV, position: 'dalle' };
}
