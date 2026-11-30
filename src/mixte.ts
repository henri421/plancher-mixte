/**
 * Poutre mixte acier-beton isostatique, dalle pleine, selon l'EN 1994-1-1.
 *
 * Unites : longueurs en mm (la portee et l'entraxe en m, comme la saisie),
 * contraintes en MPa, efforts en kN, moments en kN.m. Aucune conversion
 * implicite : les conversions sont les constantes nommees ci-dessous.
 *
 * Perimetre (etape 17, E1 et E2) : profil en I lamine du catalogue
 * (sections-ec3), dalle pleine, goujons a tete, charge uniforme. Pas de bac
 * collaborant, pas de phase de construction, pas d'interaction M-V.
 */

import { ec3Recommande, materiau, profilCatalogue, proprietes, type Nuance } from 'sections-ec3';
import { ec2Recommended } from 'beton-ec2';

const MM_PAR_M = 1000;
const N_PAR_KN = 1000;
/** N.mm vers kN.m. */
const N_MM_PAR_KNM = 1e6;
/** Limite d'elasticite de reference de la formule du degre minimal (MPa). */
const FY_REFERENCE_ETA_MIN = 355;

export interface ValeurSourcee {
  valeur: number;
  source: string;
}

/**
 * Coefficients de l'EN 1994-1-1, valeurs recommandees et sourcees. gamma_c et
 * gamma_M0 viennent des moteurs de leur domaine (beton-ec2, sections-ec3) ; un
 * parametre national changerait ici, avec sa source.
 */
export const COEFFICIENTS = {
  gammaC: { valeur: ec2Recommended().gammaC, source: 'EN 1992-1-1 §2.4.2.4, tableau 2.1N (via beton-ec2)' },
  gammaM0: ec3Recommande().gamma_M0,
  gammaV: { valeur: 1.25, source: 'EN 1994-1-1 §6.6.3.1, valeur recommandee de gamma_v' },
  alphaCompression: { valeur: 0.85, source: 'EN 1994-1-1 §6.2.1.2, bloc de compression 0,85 f_cd dans le beton' },
  kAcier: { valeur: 0.8, source: 'EN 1994-1-1 §6.6.3.1, resistance du goujon dans l acier (0,8 f_u)' },
  kBeton: { valeur: 0.29, source: 'EN 1994-1-1 §6.6.3.1, resistance du goujon dans le beton (0,29)' },
  etaVpl: { valeur: 1.0, source: 'EN 1993-1-1 §6.2.6(3), eta = 1,0 pour l aire de cisaillement minimale' },
  connexionMini: { valeur: 0.4, source: 'EN 1994-1-1 §6.6.1.2, degre de connexion minimal absolu' },
} as const;

/** Donnees de la poutre. Portee et entraxe en m ; dalle et goujons en mm. */
export interface DonneesPoutreMixte {
  profil: string; // catalogue sections-ec3 (« IPE 300 »)
  nuance: Nuance; // sections-ec3
  portee: number;
  entraxe: number;
  dalle: { type: 'pleine'; hc: number }; // mm (E3 : bac)
  fck: number; // MPa
  goujons: { d: number; hsc: number; fu: number; nDemiPortee: number }; // mm, mm, MPa, nombre
}

export interface ResultatMomentPlastique {
  position: 'dalle' | 'semelle' | 'ame';
  /** Profondeur de l'axe neutre plastique depuis le haut de la dalle (mm). */
  x: number;
  /** Moment plastique de la section mixte, connexion complete (kN.m). */
  MplRd: number;
  /** Resistance plastique de l'acier seul en traction, A f_y / gamma_M0 (kN). */
  NplA: number;
  /** Resistance de compression maximale de la dalle, 0,85 f_cd b_eff h_c (kN). */
  NcMax: number;
}

export interface ResultatGoujon {
  PRd: number;
  PRdAcier: number;
  PRdBeton: number;
  alpha: number;
}

export interface ResultatMomentResistant {
  eta: number;
  etaMin: number;
  MplaRd: number;
  MplRd: number;
  MRd: number;
  connexionSuffisante: boolean;
}

function exigerPositif(valeur: number, nom: string, unite: string): number {
  if (!Number.isFinite(valeur) || valeur <= 0) {
    throw new Error(`${nom} doit être un nombre strictement positif (${unite}).`);
  }
  return valeur;
}

/** Caracteristiques de l'acier : profil du catalogue, A, W_pl, f_y et f_yd. */
function acier(d: DonneesPoutreMixte) {
  const profil = profilCatalogue(d.profil);
  const prop = proprietes(profil);
  const mat = materiau(d.nuance, profil);
  const fyd = mat.fy / COEFFICIENTS.gammaM0.valeur;
  return {
    profil,
    A: prop.A,
    Wpl: prop.Wpl_y,
    fy: mat.fy,
    fyd,
    /** Resistance plastique de l'acier seul en traction (N). */
    NplA: prop.A * fyd,
  };
}

/** Resistance de calcul du beton f_cd = f_ck / gamma_c (MPa) et module secant E_cm (MPa). */
function beton(d: DonneesPoutreMixte) {
  const fck = exigerPositif(d.fck, 'La résistance f_ck', 'MPa');
  return {
    fck,
    fcd: fck / COEFFICIENTS.gammaC.valeur,
    /**
     * Module secant E_cm = 22 000 ((f_ck + 8) / 10)^0,3 (MPa). EN 1992-1-1,
     * tableau 3.1. Ecrit ici faute d'exposition par beton-ec2 (formule locale
     * a sa fissuration seulement).
     */
    Ecm: 22000 * ((fck + 8) / 10) ** 0.3,
  };
}

/** Largeur efficace de la dalle, b_eff = 2 b_e1 avec b_e1 = min(L/8 ; entraxe/2) (mm). EN 1994-1-1 §5.4.1.2. Une file de goujons, b_0 = 0. */
export function largeurEfficace(d: DonneesPoutreMixte): number {
  const L = exigerPositif(d.portee, 'La portée L', 'm');
  const e = exigerPositif(d.entraxe, "L'entraxe e", 'm');
  const be1 = Math.min((L * MM_PAR_M) / 8, (e * MM_PAR_M) / 2);
  return 2 * be1;
}

/**
 * Moment plastique de la section mixte en connexion complete, et position de
 * l'axe neutre plastique. Methode EN 1994-1-1 §6.2.1.2 : la compression du
 * beton N_c, bornee par 0,85 f_cd b_eff h_c, equilibre la traction de l'acier.
 *
 * Positions : dans la dalle si N_c >= N_pl,a ; dans la semelle superieure si
 * N_pl,a - N_c <= 2 b t_f f_yd ; sinon dans l'ame. La repartition de
 * contraintes de la semelle et de l'ame est rectangulaire : les conges sont
 * ignores dans la repartition, mais A (sections-ec3) reste complet.
 *
 * Le moment est calcule autour du centre de compression du beton : N_pl,a
 * multiplie par la distance acier-beton, moins la correction de l'acier
 * comprime (contrainte renversee de -2 f_yd sur l'aire comprimee).
 *
 * Nc : compression reellement transmise par les goujons (kN), par defaut
 * N_c,max (connexion complete). Une valeur inferieure donne un axe neutre
 * dans l'acier, utilise par la methode lineaire de degre partiel.
 */
export function momentPlastique(d: DonneesPoutreMixte, Nc?: number): ResultatMomentPlastique {
  const a = acier(d);
  const c = beton(d);
  const hc = exigerPositif(d.dalle.hc, "L'épaisseur de dalle h_c", 'mm');
  const bEff = largeurEfficace(d);
  const { h, b, tw, tf } = a.profil;

  const NcMax = COEFFICIENTS.alphaCompression.valeur * c.fcd * bEff * hc; // N
  if (Nc !== undefined && (!Number.isFinite(Nc) || Nc < 0 || Nc * N_PAR_KN > NcMax)) {
    throw new Error(`L'effort de compression N_c doit être compris entre 0 et N_c,max = ${(NcMax / N_PAR_KN).toFixed(1)} kN.`);
  }
  const NcUtile = Nc === undefined ? NcMax : Nc * N_PAR_KN;
  const yS = hc + h / 2; // centre de gravite de l'acier, depuis le haut de la dalle
  let position: ResultatMomentPlastique['position'];
  let x: number;
  let M: number;

  if (NcUtile >= a.NplA) {
    // Acier entierement tendu : le beton comprime N_pl,a sur x.
    position = 'dalle';
    x = a.NplA / (COEFFICIENTS.alphaCompression.valeur * c.fcd * bEff);
    const yc = x / 2;
    M = a.NplA * (yS - yc);
  } else {
    // Le beton comprime sur toute son epaisseur : centre a h_c / 2.
    const yc = hc / 2;
    const efforts = a.NplA - NcUtile;
    if (efforts <= 2 * b * tf * a.fyd) {
      position = 'semelle';
      const z = efforts / (2 * b * a.fyd); // profondeur comprimee dans la semelle (mm)
      x = hc + z;
      M = a.NplA * (yS - yc) - 2 * b * z * a.fyd * (hc + z / 2 - yc);
    } else {
      position = 'ame';
      const Sc = efforts / (2 * a.fyd); // aire d'acier comprimee (mm2) = b t_f + t_w z_w
      const zw = (Sc - b * tf) / tw;
      x = hc + tf + zw;
      M =
        a.NplA * (yS - yc) -
        2 * a.fyd * (b * tf * (hc + tf / 2 - yc) + tw * zw * (hc + tf + zw / 2 - yc));
    }
  }

  return {
    position,
    x,
    MplRd: M / N_MM_PAR_KNM,
    NplA: a.NplA / N_PAR_KN,
    NcMax: NcMax / N_PAR_KN,
  };
}

/**
 * Effort tranchant plastique de l'ame seule, V_pl,a,Rd = A_v f_y / (sqrt(3) gamma_M0)
 * (kN). A_v = A - 2 b t_f + (t_w + 2 r) t_f pour un profil en I lamine,
 * EN 1993-1-1 §6.2.6(3), minore par eta h_w t_w. Acier seul : la dalle ne
 * participe pas au cisaillement plastique.
 */
export function tranchantPlastique(d: DonneesPoutreMixte): number {
  const a = acier(d);
  const { h, b, tw, tf, r } = a.profil;
  const hw = h - 2 * tf;
  const Av = Math.max(a.A - 2 * b * tf + (tw + 2 * r) * tf, COEFFICIENTS.etaVpl.valeur * hw * tw);
  return (Av * a.fyd) / Math.sqrt(3) / N_PAR_KN;
}

/**
 * Resistance d'un goujon a tete (kN), EN 1994-1-1 §6.6.3.1 : minimum entre la
 * rupture de l'acier, 0,8 f_u pi d^2/4 / gamma_v, et l'ecrasement du beton,
 * 0,29 alpha d^2 sqrt(f_ck E_cm) / gamma_v. alpha = 1 si h_sc/d > 4 ; entre 3
 * et 4, alpha = 0,2 (h_sc/d + 1) ; en dessous de 3, la formule ne s'applique
 * pas et l'utilisateur doit reconsiderer la geometrie.
 */
export function resistanceGoujon(d: DonneesPoutreMixte): ResultatGoujon {
  const { d: diam, hsc, fu } = d.goujons;
  exigerPositif(diam, 'Le diamètre du goujon d', 'mm');
  exigerPositif(hsc, 'La hauteur du goujon h_sc', 'mm');
  exigerPositif(fu, 'La résistance du goujon f_u', 'MPa');
  const ratio = hsc / diam;
  if (ratio < 3) {
    throw new Error(`Rapport h_sc/d = ${ratio.toFixed(2)} inférieur à 3 : la résistance du goujon n'est pas définie (h_sc, mm).`);
  }
  const alpha = ratio > 4 ? 1 : 0.2 * (ratio + 1);
  const c = beton(d);
  const PRdAcier = (COEFFICIENTS.kAcier.valeur * fu * (Math.PI * diam * diam) / 4) / COEFFICIENTS.gammaV.valeur / N_PAR_KN;
  const PRdBeton = (COEFFICIENTS.kBeton.valeur * alpha * diam * diam * Math.sqrt(c.fck * c.Ecm)) / COEFFICIENTS.gammaV.valeur / N_PAR_KN;
  return { PRd: Math.min(PRdAcier, PRdBeton), PRdAcier, PRdBeton, alpha };
}

/**
 * Degre minimal de connexion eta_min, EN 1994-1-1 §6.6.1.2, profil symetrique :
 * 1 - (355 / f_y)(0,75 - 0,03 L_e), L_e en m, borne entre 0,4 et 1 ; egal a 1
 * pour L_e > 25 m. Isostatique : L_e = portee.
 */
export function degreMinimal(d: DonneesPoutreMixte): number {
  const L = exigerPositif(d.portee, 'La portée L', 'm');
  if (L > 25) return 1;
  const a = acier(d);
  const eta = 1 - (FY_REFERENCE_ETA_MIN / a.fy) * (0.75 - 0.03 * L);
  return Math.min(1, Math.max(COEFFICIENTS.connexionMini.valeur, eta));
}

/**
 * Moment resistant en connexion partielle, methode lineaire EN 1994-1-1 §6.6.1.2 :
 * eta = n P_Rd / N_c,f, avec n le nombre de goujons entre l'appui et la section
 * critique (nDemiPortee) et N_c,f = min(N_c,max ; N_pl,a). Eta est plafonne a 1.
 * M_Rd = M_pl,a,Rd + eta (M_pl,Rd - M_pl,a,Rd). Methode prudente : elle ne
 * releve pas la resistance au-dela de l'interpolation lineaire.
 */
export function momentResistant(d: DonneesPoutreMixte): ResultatMomentResistant {
  const a = acier(d);
  const pl = momentPlastique(d);
  const g = resistanceGoujon(d);
  const NcF = Math.min(pl.NcMax, pl.NplA);
  const nGoujons = exigerPositif(d.goujons.nDemiPortee, 'Le nombre de goujons par demi-portée', 'nombre');
  const eta = Math.min(1, (nGoujons * g.PRd) / NcF);
  const etaMin = degreMinimal(d);
  const MplaRd = (a.Wpl * a.fyd) / N_MM_PAR_KNM;
  const MRd = MplaRd + eta * (pl.MplRd - MplaRd);
  return {
    eta,
    etaMin,
    MplaRd,
    MplRd: pl.MplRd,
    MRd,
    connexionSuffisante: eta >= etaMin,
  };
}
