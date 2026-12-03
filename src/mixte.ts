/**
 * Poutre mixte acier-beton isostatique, dalle pleine, selon l'EN 1994-1-1.
 *
 * Unites : longueurs en mm (la portee et l'entraxe en m, comme la saisie),
 * contraintes en MPa, efforts en kN, moments en kN.m. Aucune conversion
 * implicite : les conversions sont les constantes nommees ci-dessous.
 *
 * Perimetre (etape 17, E1 a E3) : profil en I lamine du catalogue
 * (sections-ec3), dalle pleine ou sur bac collaborant, goujons a tete, charge
 * uniforme, connexion partielle lineaire, cisaillement longitudinal de la
 * dalle. Phase de construction et interaction M-V : src/construction.ts ;
 * ELS : src/els.ts.
 */

import { ec3Recommande, materiau, profilCatalogue, proprietes, type Nuance } from 'sections-ec3';
import { ec2Recommended } from 'beton-ec2';

export const MM_PAR_M = 1000;
export const N_PAR_KN = 1000;
/** N.mm vers kN.m. */
export const N_MM_PAR_KNM = 1e6;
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
  gammaC: { valeur: ec2Recommended().gammaC, source: 'EN 1992-1-1 §2.4.2.4, tableau 2.1N' },
  gammaS: { valeur: ec2Recommended().gammaS ?? 1.15, source: 'EN 1992-1-1 §2.4.2.4, tableau 2.1N' },
  gammaM0: ec3Recommande().gamma_M0,
  gammaV: { valeur: 1.25, source: 'EN 1994-1-1 §6.6.3.1, valeur recommandée de γ_V' },
  alphaCompression: { valeur: 0.85, source: 'EN 1994-1-1 §6.2.1.2, bloc de compression 0,85 f_cd dans le béton' },
  kAcier: { valeur: 0.8, source: 'EN 1994-1-1 §6.6.3.1, résistance du goujon dans l’acier (0,8 f_u)' },
  kBeton: { valeur: 0.29, source: 'EN 1994-1-1 §6.6.3.1, résistance du goujon dans le béton (0,29)' },
  etaVpl: { valeur: 1.0, source: 'EN 1993-1-1 §6.2.6(3), η = 1 pour l’aire de cisaillement minimale' },
  connexionMini: { valeur: 0.4, source: 'EN 1994-1-1 §6.6.1.2, degré de connexion minimal absolu' },
  kt0: { valeur: 0.7, source: 'EN 1994-1-1 §6.6.4.2(1), coefficient k_t pour nervures perpendiculaires à la poutre' },
  ktMaxNr1ToleFine: { valeur: 0.85, source: 'EN 1994-1-1 tableau 6.2, goujons soudés à travers la tôle, d ≤ 20 mm : n_r = 1, t ≤ 1 mm' },
  ktMaxNr1ToleEpaisse: { valeur: 1.0, source: 'EN 1994-1-1 tableau 6.2, goujons soudés à travers la tôle, d ≤ 20 mm : n_r = 1, t > 1 mm' },
  ktMaxNr2ToleFine: { valeur: 0.7, source: 'EN 1994-1-1 tableau 6.2, goujons soudés à travers la tôle, d ≤ 20 mm : n_r = 2, t ≤ 1 mm' },
  ktMaxNr2ToleEpaisse: { valeur: 0.8, source: 'EN 1994-1-1 tableau 6.2, goujons soudés à travers la tôle, d ≤ 20 mm : n_r = 2, t > 1 mm' },
  modeleTreillis: { valeur: 1, source: 'EN 1994-1-1 §6.6.6.2, modèle de treillis (renvoi à l’EN 1992-1-1 §6.2.4)' },
  nu: { valeur: 0.6, source: 'EN 1992-1-1 §6.2.2(6), nu = 0,6 (1 - f_ck/250)' },
} as const;

/** Type de dalle : pleine (h_c) ou bac collaborant a nervures perpendiculaires a la poutre. */
export type Dalle =
  | { type: 'pleine'; hc: number }
  | { type: 'bac'; hp: number; hc: number; b0: number; t: number; nr: number };

/** Donnees de la poutre. Portee et entraxe en m ; dalle et goujons en mm. */
export interface DonneesPoutreMixte {
  profil: string; // catalogue sections-ec3 (« IPE 300 »)
  nuance: Nuance; // sections-ec3
  portee: number;
  entraxe: number;
  /** Pleine : h_c ; bac : h_p nervures, h_c beton au-dessus, b_0 largeur moyenne, t epaisseur de tole, n_r goujons par nervure (mm). */
  dalle: Dalle;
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
  /** Reduction k_t pour une dalle sur bac (1 pour une dalle pleine). */
  kt: number;
}

export interface ResultatMomentResistant {
  eta: number;
  etaMin: number;
  MplaRd: number;
  MplRd: number;
  MRd: number;
  connexionSuffisante: boolean;
}

export interface ResultatCisaillement {
  /** Effort longitudinal transmis a mi-portee, eta x N_c,f (kN). */
  NcTransmis: number;
  /** Epaisseur cisaillee de la dalle, h_c (mm). */
  hf: number;
  /** Contrainte de cisaillement longitudinal, v_Ed (MPa). */
  vEd: number;
  /** Resistance de la bielle, v_Rd,max (MPa). */
  vRdMax: number;
  /** v_Ed <= v_Rd,max. */
  ecrasementOk: boolean;
  /** Armatures transversales, A_sf / s_f (mm2/m). */
  AsfSurSf: number;
}

export function exigerPositif(valeur: number, nom: string, unite: string): number {
  if (!Number.isFinite(valeur) || valeur <= 0) {
    throw new Error(`${nom} doit être un nombre strictement positif (${unite}).`);
  }
  return valeur;
}

/** Caracteristiques de l'acier : profil du catalogue, A, W_pl, f_y et f_yd. */
export function acier(d: DonneesPoutreMixte) {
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
export function beton(d: DonneesPoutreMixte) {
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
 * Pour une dalle sur bac, seul le beton au-dessus des nervures est comprime :
 * la hauteur h_p des nervures decale l'acier sans augmenter N_c,max.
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
  const hp = d.dalle.type === 'bac' ? d.dalle.hp : 0;
  const bEff = largeurEfficace(d);
  const { h, b, tw, tf } = a.profil;

  const NcMax = COEFFICIENTS.alphaCompression.valeur * c.fcd * bEff * hc; // N
  if (Nc !== undefined && (!Number.isFinite(Nc) || Nc < 0 || Nc * N_PAR_KN > NcMax)) {
    throw new Error(`L'effort de compression N_c doit être compris entre 0 et N_c,max = ${(NcMax / N_PAR_KN).toFixed(1)} kN.`);
  }
  const NcUtile = Nc === undefined ? NcMax : Nc * N_PAR_KN;
  const yS = hc + hp + h / 2; // centre de gravite de l'acier, depuis le haut de la dalle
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
      x = hc + hp + z;
      M = a.NplA * (yS - yc) - 2 * b * z * a.fyd * (hc + hp + z / 2 - yc);
    } else {
      position = 'ame';
      const Sc = efforts / (2 * a.fyd); // aire d'acier comprimee (mm2) = b t_f + t_w z_w
      const zw = (Sc - b * tf) / tw;
      x = hc + hp + tf + zw;
      M =
        a.NplA * (yS - yc) -
        2 * a.fyd * (b * tf * (hc + hp + tf / 2 - yc) + tw * zw * (hc + hp + tf + zw / 2 - yc));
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
/** Aire de cisaillement A_v (mm²) et f_yd (MPa) du profil, EN 1993-1-1 §6.2.6(3) a) : les termes de V_pl,Rd. */
export function aireCisaillement(d: DonneesPoutreMixte): { Av: number; fyd: number } {
  const a = acier(d);
  const { h, b, tw, tf, r } = a.profil;
  const hw = h - 2 * tf;
  return { Av: Math.max(a.A - 2 * b * tf + (tw + 2 * r) * tf, COEFFICIENTS.etaVpl.valeur * hw * tw), fyd: a.fyd };
}

export function tranchantPlastique(d: DonneesPoutreMixte): number {
  const { Av, fyd } = aireCisaillement(d);
  return (Av * fyd) / Math.sqrt(3) / N_PAR_KN;
}

/**
 * Reduction k_t de la resistance des goujons pour une dalle sur bac
 * collaborant a nervures perpendiculaires a la poutre, EN 1994-1-1 §6.6.4.2 :
 * k_t = k_t0 / sqrt(n_r) x (b_0/h_p) x (h_sc/h_p - 1), plafonne par k_t,max
 * (EN 1994-1-1 tableau 6.2, goujons soudés à travers la tôle, d ≤ 20 mm).
 * Dalle pleine : k_t = 1. Les domaines de validite de la formule (n_r, h_p,
 * b_0, d, h_sc) sont verifies et rejetes par une Error si necessaire.
 */
export function reductionBac(d: DonneesPoutreMixte): number {
  if (d.dalle.type === 'pleine') return 1;
  const { hp, b0, t, nr } = d.dalle;
  const { d: diam, hsc } = d.goujons;
  if (nr !== 1 && nr !== 2) {
    throw new Error(`Le nombre de goujons par nervure n_r doit valoir 1 ou 2 (reçu : ${nr}).`);
  }
  exigerPositif(hp, 'La hauteur des nervures h_p', 'mm');
  exigerPositif(b0, 'La largeur moyenne de nervure b_0', 'mm');
  if (hp > 85) {
    throw new Error(`La hauteur des nervures h_p ne doit pas dépasser 85 mm (reçue : ${hp} mm).`);
  }
  if (b0 < hp) {
    throw new Error(`La largeur moyenne de nervure b_0 doit être au moins égale à h_p (b_0 = ${b0} mm, h_p = ${hp} mm).`);
  }
  if (diam > 20) {
    throw new Error(`La réduction k_t n'est valable que pour un diamètre de goujon d ne dépassant pas 20 mm (reçu : ${diam} mm).`);
  }
  if (hsc - hp < 2 * diam) {
    throw new Error(`La hauteur h_sc du goujon doit dépasser la nervure d'au moins 2 d (h_sc - h_p = ${hsc - hp} mm < ${2 * diam} mm).`);
  }
  const ktMax =
    nr === 1
      ? (t <= 1.0 ? COEFFICIENTS.ktMaxNr1ToleFine.valeur : COEFFICIENTS.ktMaxNr1ToleEpaisse.valeur)
      : (t <= 1.0 ? COEFFICIENTS.ktMaxNr2ToleFine.valeur : COEFFICIENTS.ktMaxNr2ToleEpaisse.valeur);
  const kt = (COEFFICIENTS.kt0.valeur / Math.sqrt(nr)) * (b0 / hp) * (hsc / hp - 1);
  return Math.min(kt, ktMax);
}

/**
 * Resistance d'un goujon a tete (kN), EN 1994-1-1 §6.6.3.1 : minimum entre la
 * rupture de l'acier, 0,8 f_u pi d^2/4 / gamma_v, et l'ecrasement du beton,
 * 0,29 alpha d^2 sqrt(f_ck E_cm) / gamma_v. alpha = 1 si h_sc/d > 4 ; entre 3
 * et 4, alpha = 0,2 (h_sc/d + 1) ; en dessous de 3, la formule ne s'applique
 * pas et l'utilisateur doit reconsiderer la geometrie. Pour une dalle sur bac,
 * P_Rd = k_t x min(P_Rd,a ; P_Rd,c) (EN 1994-1-1 §6.6.4.2) ; P_Rd,a et P_Rd,c
 * sont renvoyes sans reduction.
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
  const kt = reductionBac(d);
  const c = beton(d);
  const PRdAcier = (COEFFICIENTS.kAcier.valeur * fu * (Math.PI * diam * diam) / 4) / COEFFICIENTS.gammaV.valeur / N_PAR_KN;
  const PRdBeton = (COEFFICIENTS.kBeton.valeur * alpha * diam * diam * Math.sqrt(c.fck * c.Ecm)) / COEFFICIENTS.gammaV.valeur / N_PAR_KN;
  return { PRd: kt * Math.min(PRdAcier, PRdBeton), PRdAcier, PRdBeton, alpha, kt };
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

/**
 * Cisaillement longitudinal de la dalle et armatures transversales, EN
 * 1994-1-1 §6.6.6.2 (modele de treillis, renvoi a EN 1992-1-1 §6.2.4). Deux
 * plans de cisaillement sont consideres le long de la poutre, sur la distance
 * dx = L/2 de l'appui a mi-portee : v_Ed = (N_c / 2) / (h_f dx), avec N_c
 * l'effort transmis a mi-portee, eta N_c,f, identique a momentResistant.
 *
 * Bielle : v_Rd,max = nu f_cd cot(theta) / (1 + cot^2(theta)), avec
 * nu = 0,6 (1 - f_ck/250) (EN 1992-1-1 §6.2.2(6)). Armatures : A_sf/s_f =
 * v_Ed h_f / (f_yd cot(theta)) avec f_yd = f_yk / gamma_s. La contribution de
 * la tole du bac est ignoree (prudent).
 */
export function cisaillementLongitudinal(
  d: DonneesPoutreMixte,
  options: { cotTheta?: number; fyk?: number } = {},
): ResultatCisaillement {
  const cotTheta = options.cotTheta ?? 2;
  const fyk = exigerPositif(options.fyk ?? 500, "La limite d'élasticité des armatures f_yk", 'MPa');
  if (!Number.isFinite(cotTheta) || cotTheta < 1 || cotTheta > 2) {
    throw new Error(`Le coefficient cot theta doit être compris entre 1 et 2 (reçu : ${cotTheta}).`);
  }
  const c = beton(d);
  const pl = momentPlastique(d);
  const g = resistanceGoujon(d);
  const L = exigerPositif(d.portee, 'La portée L', 'm');
  const hf = exigerPositif(d.dalle.hc, "L'épaisseur de dalle h_c", 'mm');
  const nGoujons = exigerPositif(d.goujons.nDemiPortee, 'Le nombre de goujons par demi-portée', 'nombre');
  const NcF = Math.min(pl.NcMax, pl.NplA);
  const eta = Math.min(1, (nGoujons * g.PRd) / NcF);
  const NcTransmis = eta * NcF; // kN
  const dx = (L * MM_PAR_M) / 2; // mm, de l'appui a mi-portee
  const vEd = (NcTransmis * N_PAR_KN) / 2 / (hf * dx); // MPa
  const nu = COEFFICIENTS.nu.valeur * (1 - c.fck / 250);
  const vRdMax = (nu * c.fcd * cotTheta) / (1 + cotTheta * cotTheta); // MPa
  const fyd = fyk / COEFFICIENTS.gammaS.valeur; // MPa
  const AsfSurSf = ((vEd * hf) / (fyd * cotTheta)) * MM_PAR_M; // mm2/mm -> mm2/m
  return { NcTransmis, hf, vEd, vRdMax, ecrasementOk: vEd <= vRdMax, AsfSurSf };
}
