// Tests d'acceptation du noyau de plancher-mixte (etape 17, taches E1 et E2) : poutre mixte acier-beton
// isostatique, dalle pleine. Toutes les valeurs sont calculees a la main ci-dessous. A ne pas modifier.
//
// Cas de reference : IPE 300 en S355 (h = 300, b = 150, t_w = 7,1, t_f = 10,7, r = 15 mm ;
// A = 2.150.10,7 + (300 - 21,4).7,1 + (4 - pi).15^2 = 5 381,2 mm2), dalle pleine C25/30,
// gamma_c = 1,5, gamma_M0 = 1,0, gamma_V = 1,25.
import { describe, expect, it } from 'vitest';
import {
  degreMinimal,
  largeurEfficace,
  momentPlastique,
  momentResistant,
  resistanceGoujon,
  tranchantPlastique,
  type DonneesPoutreMixte,
} from '../src/index';

const proche = (x: number, attendu: number, rel: number) =>
  expect(Math.abs(x - attendu) / Math.abs(attendu)).toBeLessThanOrEqual(rel);

/** Portee 8 m, entraxe 3 m, dalle de 120 mm, goujons d = 19, h_sc = 100, f_u = 450, 20 par demi-portee. */
const cas1 = (): DonneesPoutreMixte => ({
  profil: 'IPE 300',
  nuance: 'S355',
  portee: 8,
  entraxe: 3,
  dalle: { type: 'pleine', hc: 120 },
  fck: 25,
  goujons: { d: 19, hsc: 100, fu: 450, nDemiPortee: 20 },
});

/** Portee 6 m, entraxe 2 m, dalle de 60 mm : axe neutre plastique dans la semelle superieure. */
const cas2 = (): DonneesPoutreMixte => ({ ...cas1(), portee: 6, entraxe: 2, dalle: { type: 'pleine', hc: 60 } });

describe('E1 largeur efficace et moment plastique, connexion complete', () => {
  it('b_eff = 2 min(L/8 ; entraxe/2) : 2 000 mm (cas 1), 1 500 mm (cas 2)', () => {
    expect(largeurEfficace(cas1())).toBeCloseTo(2000, 6);
    expect(largeurEfficace(cas2())).toBeCloseTo(1500, 6);
  });

  it('cas 1 : axe neutre dans la dalle, x = 67,42 mm, M_pl,Rd = 451,4 kN.m', () => {
    // N_pl,a = 5 381,2 x 355 = 1 910,3 kN ; N_c,max = 0,85 x 25/1,5 x 2 000 x 120 = 3 400 kN > N_pl,a.
    // x = 1 910 326 / (0,85 x 16,667 x 2 000) = 67,42 mm ; M = N_pl,a (150 + 120 - x/2) = 451,39 kN.m.
    const r = momentPlastique(cas1());
    expect(r.position).toBe('dalle');
    proche(r.x, 67.42, 2e-3);
    proche(r.MplRd, 451.39, 2e-3);
    proche(r.NplA, 1910.3, 2e-3);
    proche(r.NcMax, 3400, 1e-6);
  });

  it('cas 2 : axe neutre dans la semelle, M_pl,Rd = 322,9 kN.m', () => {
    // N_c,max = 0,85 x 16,667 x 1 500 x 60 = 1 275 kN < N_pl,a ; semelle comprimee sur
    // z = (1 910,3 - 1 275) / (2 x 150 x 355) = 5,966 mm < t_f ; C_s = 150 z 355 = 317,7 kN.
    // Autour du centre de la dalle : M = N_pl,a x 180 - 2 C_s (30 + z/2) = 343,86 - 20,96 = 322,90 kN.m.
    const r = momentPlastique(cas2());
    expect(r.position).toBe('semelle');
    proche(r.x, 60 + 5.966, 2e-3);
    proche(r.MplRd, 322.9, 3e-3);
  });

  it('effort tranchant plastique de l acier seul : A_v = 2 568,2 mm2, V_pl,a,Rd = 526,4 kN', () => {
    // A_v = A - 2 b t_f + (t_w + 2 r) t_f = 5 381,2 - 3 210 + 37,1 x 10,7 = 2 568,2 mm2.
    proche(tranchantPlastique(cas1()), 526.4, 2e-3);
  });
});

describe('E2 goujons et connexion partielle', () => {
  it('P_Rd = min(acier 81,66 ; beton 74,29) = 74,29 kN', () => {
    // E_cm = 22 ((25 + 8)/10)^0,3 = 31,476 GPa ; h_sc/d = 5,26 > 4 : alpha = 1.
    // Acier : 0,8 x 450 x pi 19^2/4 / 1,25 = 81,66 kN.
    // Beton : 0,29 x 1 x 19^2 x sqrt(25 x 31 476) / 1,25 = 74,29 kN.
    const g = resistanceGoujon(cas1());
    proche(g.PRdAcier, 81.66, 2e-3);
    proche(g.PRdBeton, 74.29, 2e-3);
    proche(g.PRd, 74.29, 2e-3);
  });

  it('alpha = 0,2 (h_sc/d + 1) si 3 <= h_sc/d <= 4', () => {
    // h_sc = 70 : h_sc/d = 3,684 ; alpha = 0,2 x 4,684 = 0,9368 ; P_beton = 74,29 x 0,9368 = 69,60 kN.
    const g = resistanceGoujon({ ...cas1(), goujons: { ...cas1().goujons, hsc: 70 } });
    proche(g.PRdBeton, 69.6, 3e-3);
  });

  it('degre minimal de connexion, S355, L = 8 m : 1 - (0,75 - 0,03 x 8) = 0,49', () => {
    proche(degreMinimal(cas1()), 0.49, 1e-9);
    // L = 4 m : 1 - (0,75 - 0,12) = 0,37 < 0,4 : 0,4.
    proche(degreMinimal({ ...cas1(), portee: 4 }), 0.4, 1e-9);
    // L > 25 m : 1.
    proche(degreMinimal({ ...cas1(), portee: 26 }), 1, 1e-9);
  });

  it('connexion partielle, methode lineaire : eta = 0,778, M_Rd = 400,7 kN.m', () => {
    // N_c,f = min(N_c,max ; N_pl,a) = 1 910,3 kN ; N_c = 20 x 74,29 = 1 485,9 kN ; eta = 0,7778.
    // M_pl,a,Rd = W_pl f_y = 628,4 cm3 x 355 = 223,1 kN.m (W_pl de sections-ec3, a 0,5 %).
    // M_Rd = 223,1 + 0,7778 (451,4 - 223,1) = 400,7 kN.m.
    const r = momentResistant(cas1());
    proche(r.eta, 0.7778, 3e-3);
    proche(r.MplaRd, 223.1, 5e-3);
    proche(r.MRd, 400.7, 5e-3);
    expect(r.etaMin).toBeCloseTo(0.49, 9);
    expect(r.connexionSuffisante).toBe(true);
  });

  it('connexion complete quand n P_Rd >= N_c,f : M_Rd = M_pl,Rd', () => {
    const r = momentResistant({ ...cas1(), goujons: { ...cas1().goujons, nDemiPortee: 40 } });
    expect(r.eta).toBe(1);
    proche(r.MRd, 451.39, 2e-3);
  });

  it('connexion insuffisante (eta < eta_min) signalee', () => {
    // 10 goujons : eta = 742,9 / 1 910,3 = 0,389 < 0,49.
    const r = momentResistant({ ...cas1(), goujons: { ...cas1().goujons, nDemiPortee: 10 } });
    expect(r.connexionSuffisante).toBe(false);
  });

  it('refus des donnees invalides, messages en francais', () => {
    expect(() => largeurEfficace({ ...cas1(), portee: 0 })).toThrow(/portée/);
    expect(() => resistanceGoujon({ ...cas1(), goujons: { ...cas1().goujons, hsc: 50 } })).toThrow(/h_sc/);
    expect(() => momentPlastique({ ...cas1(), profil: 'XYZ 1' })).toThrow();
  });
});
