// Tests d'acceptation de la tache E3 (etape 17) : dalle sur bac collaborant a nervures perpendiculaires
// a la poutre, reduction k_t des goujons, cisaillement longitudinal de la dalle et armatures
// transversales. Valeurs calculees a la main ci-dessous. A ne pas modifier.
//
// Reference : IPE 300 S355 (A = 5 381,2 mm2, N_pl,a = 1 910,33 kN), C25/30 (0,85 f_cd = 14,167 MPa),
// goujons d = 19, f_u = 450 (P_Rd sans reduction = 74,294 kN, cote beton).
import { describe, expect, it } from 'vitest';
import {
  cisaillementLongitudinal,
  momentPlastique,
  momentResistant,
  reductionBac,
  resistanceGoujon,
  type DonneesPoutreMixte,
} from '../src/index';

const proche = (x: number, attendu: number, rel: number) =>
  expect(Math.abs(x - attendu) / Math.abs(attendu)).toBeLessThanOrEqual(rel);

/** Portee 8 m, entraxe 3 m (b_eff = 2 000 mm), bac h_p = 58, b_0 = 88, t = 1,0 mm, beton h_c = 70 mm au-dessus des nervures. */
const bac = (): DonneesPoutreMixte => ({
  profil: 'IPE 300',
  nuance: 'S355',
  portee: 8,
  entraxe: 3,
  dalle: { type: 'bac', hp: 58, hc: 70, b0: 88, t: 1.0, nr: 1 },
  fck: 25,
  goujons: { d: 19, hsc: 100, fu: 450, nDemiPortee: 20 },
});

/** Portee 6 m, entraxe 2 m (b_eff = 1 500 mm), h_c = 50 mm : axe neutre dans la semelle. */
const bacMince = (): DonneesPoutreMixte => ({ ...bac(), portee: 6, entraxe: 2, dalle: { type: 'bac', hp: 58, hc: 50, b0: 88, t: 1.0, nr: 1 } });

/** Dalle pleine du cas 1 de mixte.test.ts (h_c = 120 mm). */
const pleine = (): DonneesPoutreMixte => ({ ...bac(), dalle: { type: 'pleine', hc: 120 } });

describe('E3 moment plastique avec bac (beton au-dessus des nervures seulement)', () => {
  it('axe neutre dans la dalle : x = 67,42 mm, M_pl,Rd = 466,67 kN.m', () => {
    // N_c,max = 14,167 x 2 000 x 70 = 1 983,3 kN > N_pl,a. x = 1 910 326 / (14,167 x 2 000) = 67,42 mm < h_c.
    // Bras : h/2 + h_p + h_c - x/2 = 150 + 58 + 70 - 33,71 = 244,29 mm ; M = 1 910,33 x 0,24429 = 466,67 kN.m.
    const r = momentPlastique(bac());
    expect(r.position).toBe('dalle');
    proche(r.NcMax, 1983.3, 1e-3);
    proche(r.x, 67.42, 2e-3);
    proche(r.MplRd, 466.67, 2e-3);
  });

  it('axe neutre dans la semelle : x = h_c + h_p + z = 115,96 mm, M_pl,Rd = 371,36 kN.m', () => {
    // N_c,max = 14,167 x 1 500 x 50 = 1 062,5 kN ; z = (1 910,33 - 1 062,5) / (2 x 150 x 355) = 7,961 mm < t_f.
    // C_s = 150 z 355 = 423,91 kN. Autour du centre du beton (h_c/2 = 25 mm sous le haut) :
    // M = 1 910,33 x (25 + 58 + 150) - 2 x 423,91 x (25 + 58 + z/2) = 445,11 - 73,74 = 371,36 kN.m.
    const r = momentPlastique(bacMince());
    expect(r.position).toBe('semelle');
    proche(r.NcMax, 1062.5, 1e-3);
    proche(r.x, 50 + 58 + 7.961, 2e-3);
    proche(r.MplRd, 371.36, 3e-3);
  });
});

describe('E3 reduction k_t des goujons (nervures perpendiculaires)', () => {
  it('n_r = 1 : k_t = 0,7 (b_0/h_p)(h_sc/h_p - 1) = 0,7691 ; P_Rd = 57,14 kN', () => {
    // 0,7 x (88/58) x (100/58 - 1) = 0,7 x 1,51724 x 0,72414 = 0,76908 < k_t,max = 0,85 (t <= 1 mm).
    proche(reductionBac(bac()), 0.76908, 1e-3);
    const g = resistanceGoujon(bac());
    proche(g.kt, 0.76908, 1e-3);
    proche(g.PRdBeton, 74.29, 2e-3); // valeurs sans reduction
    proche(g.PRd, 57.14, 2e-3);
  });

  it('n_r = 2 : k_t = 0,7/sqrt(2) x 1,09869 = 0,5438 (sous k_t,max = 0,70)', () => {
    const d = bac();
    proche(reductionBac({ ...d, dalle: { type: 'bac', hp: 58, hc: 70, b0: 88, t: 1.0, nr: 2 } }), 0.54382, 1e-3);
  });

  it('plafonds k_t,max : 0,85 si t <= 1 mm, 1,0 au-dela (n_r = 1)', () => {
    // b_0 = 120, h_sc = 125 : 0,7 x (120/58) x (125/58 - 1) = 1,673, plafonne.
    const large = { ...bac(), goujons: { ...bac().goujons, hsc: 125 } };
    proche(reductionBac({ ...large, dalle: { type: 'bac', hp: 58, hc: 70, b0: 120, t: 1.0, nr: 1 } }), 0.85, 1e-9);
    proche(reductionBac({ ...large, dalle: { type: 'bac', hp: 58, hc: 70, b0: 120, t: 1.2, nr: 1 } }), 1.0, 1e-9);
    // n_r = 2 : 0,70 si t <= 1 mm, 0,80 au-dela.
    proche(reductionBac({ ...large, dalle: { type: 'bac', hp: 58, hc: 70, b0: 120, t: 1.0, nr: 2 } }), 0.7, 1e-9);
    proche(reductionBac({ ...large, dalle: { type: 'bac', hp: 58, hc: 70, b0: 120, t: 1.2, nr: 2 } }), 0.8, 1e-9);
  });

  it('dalle pleine : k_t = 1, P_Rd inchange (74,29 kN)', () => {
    expect(reductionBac(pleine())).toBe(1);
    const g = resistanceGoujon(pleine());
    expect(g.kt).toBe(1);
    proche(g.PRd, 74.29, 2e-3);
  });

  it('connexion partielle avec bac : eta = 0,5982, M_Rd = 368,8 kN.m', () => {
    // N_c,f = min(1 983,3 ; 1 910,33) = 1 910,33 kN ; N_c = 20 x 57,139 = 1 142,78 kN ; eta = 0,59822.
    // M_Rd = 223,1 + 0,59822 x (466,67 - 223,1) = 368,8 kN.m.
    const r = momentResistant(bac());
    proche(r.eta, 0.59822, 3e-3);
    proche(r.MplRd, 466.67, 2e-3);
    proche(r.MRd, 368.8, 5e-3);
    expect(r.connexionSuffisante).toBe(true);
  });

  it('refus des bacs hors du domaine de la formule, messages en francais', () => {
    const d = bac();
    const avec = (dalle: Partial<{ hp: number; hc: number; b0: number; t: number; nr: number }>): DonneesPoutreMixte =>
      ({ ...d, dalle: { type: 'bac', hp: 58, hc: 70, b0: 88, t: 1.0, nr: 1, ...dalle } }) as DonneesPoutreMixte;
    expect(() => reductionBac(avec({ hp: 90, b0: 100 }))).toThrow(/h_p/); // h_p > 85 mm
    expect(() => reductionBac(avec({ b0: 50 }))).toThrow(/b_0/); // b_0 < h_p
    expect(() => reductionBac(avec({ nr: 3 }))).toThrow(/n_r/); // 1 ou 2 goujons par nervure
    expect(() => reductionBac(avec({ hp: 70, b0: 88 }))).toThrow(/h_sc/); // h_sc - h_p = 30 < 2 d = 38
    expect(() => reductionBac({ ...d, goujons: { ...d.goujons, d: 22, hsc: 125 } })).toThrow(/20/); // d > 20 mm
    expect(() => momentPlastique(avec({ hc: 0 }))).toThrow(/h_c/);
  });
});

describe('E3 cisaillement longitudinal de la dalle et armatures transversales', () => {
  it('dalle pleine, cas 1 : v_Ed = 1,548 MPa, A_sf/s_f = 213,6 mm2/m, bielle 3,600 MPa', () => {
    // N_c transmis = eta N_c,f = 20 x 74,294 = 1 485,9 kN, deux plans, sur L/2 = 4 000 mm, h_f = 120 mm :
    // v_Ed = 742 940 / (120 x 4 000) = 1,5478 MPa.
    // Bielle (cot theta = 2) : nu f_cd sin cos = 0,6 (1 - 25/250) x 16,667 x 0,4 = 3,600 MPa.
    // Armatures (f_yd = 500/1,15 = 434,78 MPa) : 1,5478 x 120 / (434,78 x 2) = 0,21360 mm2/mm = 213,6 mm2/m.
    const r = cisaillementLongitudinal(pleine());
    proche(r.NcTransmis, 1485.9, 2e-3);
    expect(r.hf).toBeCloseTo(120, 9);
    proche(r.vEd, 1.5478, 2e-3);
    proche(r.vRdMax, 3.6, 1e-3);
    expect(r.ecrasementOk).toBe(true);
    proche(r.AsfSurSf, 213.6, 2e-3);
  });

  it('bac : h_f = h_c = 70 mm, v_Ed = 2,041 MPa, A_sf/s_f = 164,3 mm2/m', () => {
    // N_c = 1 142,78 kN : 571 390 / (70 x 4 000) = 2,0407 MPa ; 2,0407 x 70 / 869,57 = 0,16428 mm2/mm.
    const r = cisaillementLongitudinal(bac());
    expect(r.hf).toBeCloseTo(70, 9);
    proche(r.vEd, 2.0407, 2e-3);
    proche(r.AsfSurSf, 164.3, 2e-3);
    expect(r.ecrasementOk).toBe(true);
  });

  it('cot theta = 1 : bielle 4,500 MPa, armatures doublees (427,2 mm2/m) ; f_yk modifiable', () => {
    const r = cisaillementLongitudinal(pleine(), { cotTheta: 1 });
    proche(r.vRdMax, 4.5, 1e-3); // 0,54 x 16,667 x 0,5
    proche(r.AsfSurSf, 427.2, 2e-3);
    const r400 = cisaillementLongitudinal(pleine(), { fyk: 400 });
    proche(r400.AsfSurSf, 213.6 * 500 / 400, 2e-3);
  });

  it('ecrasement des bielles signale, cot theta hors [1 ; 2] refuse', () => {
    // Portee 3 m, entraxe 3 m : b_eff = 750 mm, h_c = 120, 40 goujons (connexion complete).
    // N_c,max = 14,167 x 750 x 120 = 1 275 kN < N_pl,a : v_Ed = 637 500 / (120 x 1 500) = 3,542 MPa < 3,600.
    const court = { ...pleine(), portee: 3, goujons: { ...pleine().goujons, nDemiPortee: 40 } };
    const ok = cisaillementLongitudinal(court);
    proche(ok.NcTransmis, 1275, 2e-3);
    proche(ok.vEd, 3.5417, 2e-3);
    expect(ok.ecrasementOk).toBe(true);
    // IPE 450 (N_pl,a = 9 882 x 355 = 3 508 kN) et f_ck = 50 : 0,85 f_cd = 28,333 MPa,
    // N_c,max = 28,333 x 750 x 120 = 2 550 kN < N_pl,a ; P_Rd = 81,66 kN (acier), 40 x 81,66 > 2 550 : eta = 1.
    // v_Ed = 1 275 000 / 180 000 = 7,083 MPa ; bielle 0,6 (1 - 50/250) x 33,333 x 0,4 = 6,400 MPa : ecrasement.
    const ko = cisaillementLongitudinal({ ...court, profil: 'IPE 450', fck: 50 });
    proche(ko.vEd, 7.0833, 2e-3);
    proche(ko.vRdMax, 6.4, 1e-3);
    expect(ko.ecrasementOk).toBe(false);
    expect(() => cisaillementLongitudinal(pleine(), { cotTheta: 2.5 })).toThrow(/cot/);
    expect(() => cisaillementLongitudinal(pleine(), { cotTheta: 0.8 })).toThrow(/cot/);
  });
});
