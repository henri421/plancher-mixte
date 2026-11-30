// Tests d'acceptation de la tache E5 (etape 17) : etats limites de service de la poutre mixte isostatique,
// section non fissuree (moment positif), beton au-dessus des nervures seulement. A ne pas modifier.
//
// IPE 300 de sections-ec3 : A = 5 380,07 mm2, I_a = 83 539 129 mm4. E_a = 210 000 MPa.
// C25/30 : E_cm = 22 000 x 3,3^0,3 = 31 475,8 MPa ; n_0 = E_a / E_cm = 6,6718.
// Long terme (charges permanentes) : n_L = n_0 (1 + psi_L phi_t), psi_L = 1,1, phi_t = 2 : n_L = 21,3497.
// Fleches de la poutre isostatique sous charge uniforme : 5 q L^4 / (384 E_a I).
import { describe, expect, it } from 'vitest';
import { coefficientEquivalence, inertieHomogeneisee, verifierEls, type DonneesPoutreMixte } from '../src/index';

const proche = (x: number, attendu: number, rel: number) =>
  expect(Math.abs(x - attendu) / Math.abs(attendu)).toBeLessThanOrEqual(rel);

const pleine = (): DonneesPoutreMixte => ({
  profil: 'IPE 300',
  nuance: 'S355',
  portee: 8,
  entraxe: 3,
  dalle: { type: 'pleine', hc: 120 },
  fck: 25,
  goujons: { d: 19, hsc: 100, fu: 450, nDemiPortee: 20 },
});

const bac = (): DonneesPoutreMixte => ({ ...pleine(), dalle: { type: 'bac', hp: 58, hc: 70, b0: 88, t: 1.0, nr: 1 } });

/** Construction non etayee : g_a = 4,5 kN/m sur l'acier seul ; puis g = 3 kN/m et q = 9 kN/m sur la section mixte. */
const charges = { gA: 4.5, g: 3, q: 9, phi: 2 };

describe('E5 coefficient d equivalence et inertie homogeneisee', () => {
  it('n_0 = 6,6718 ; n_L = n_0 (1 + 1,1 x 2) = 21,3497', () => {
    proche(coefficientEquivalence(pleine()), 6.67179, 1e-4);
    proche(coefficientEquivalence(pleine(), { phi: 2, psiL: 1.1 }), 21.34973, 1e-4);
  });

  it('dalle pleine, n_0 : y_G = 87,32 mm sous le haut de la dalle, I = 333,10 x 10^6 mm4', () => {
    // A_c/n = 2 000 x 120 / 6,6718 = 35 973 mm2 a 60 mm ; acier a 120 + 150 = 270 mm.
    // y_G = (35 973 x 60 + 5 380,07 x 270) / 41 353 = 87,32 mm.
    // I = I_a + A (270 - y_G)^2 + (b_eff/n) h_c^3 / 12 + (A_c/n)(y_G - 60)^2 = 333 098 673 mm4.
    const r = inertieHomogeneisee(pleine(), coefficientEquivalence(pleine()));
    proche(r.yG, 87.322, 1e-4);
    proche(r.I, 333098673, 1e-4);
  });

  it('dalle pleine, n_L : y_G = 127,97 mm (sous la dalle), I = 257,49 x 10^6 mm4', () => {
    const r = inertieHomogeneisee(pleine(), 21.34973114);
    proche(r.yG, 127.973, 1e-4);
    proche(r.I, 257492522, 1e-4);
  });

  it('bac (h_c = 70, h_p = 58), n_0 : acier a 70 + 58 + 150 = 278 mm ; y_G = 84,59 mm, I = 344,96 x 10^6 mm4', () => {
    const r = inertieHomogeneisee(bac(), 6.671790981);
    proche(r.yG, 84.589, 1e-4);
    proche(r.I, 344964984, 1e-4);
  });

  it('refus : n <= 0', () => {
    expect(() => inertieHomogeneisee(pleine(), 0)).toThrow(/n/);
  });
});

describe('E5 fleches et frequence propre', () => {
  it('dalle pleine : fleches 13,68 + 2,96 + 6,86 = 23,50 mm (L/340), f = 7,53 Hz', () => {
    // delta_a = 5 x 4,5 x 8 000^4 / (384 x 210 000 x 83 539 129) = 13,681 mm (acier seul, non etaye).
    // delta_g = 5 x 3 x 8 000^4 / (384 x 210 000 x 257 492 522) = 2,959 mm (n_L).
    // delta_q = 5 x 9 x 8 000^4 / (384 x 210 000 x 333 098 673) = 6,862 mm (n_0).
    // Frequence : delta sous g_a + g = 7,5 kN/m avec I(n_0) = 5,718 mm ; f = 18 / sqrt(5,718) = 7,527 Hz.
    const r = verifierEls(pleine(), charges);
    proche(r.n0, 6.67179, 1e-4);
    proche(r.nL, 21.34973, 1e-4);
    proche(r.deltaA, 13.6805, 1e-4);
    proche(r.deltaG, 2.95894, 1e-4);
    proche(r.deltaQ, 6.86197, 1e-4);
    proche(r.deltaTotal, 23.5014, 1e-4);
    proche(r.rapport, 340.405, 1e-4);
    proche(r.deltaFrequence, 5.71831, 1e-4);
    proche(r.frequence, 7.52729, 1e-4);
  });

  it('bac : 13,68 + 2,92 + 6,63 = 23,23 mm (L/344), f = 7,66 Hz', () => {
    const r = verifierEls(bac(), charges);
    proche(r.deltaG, 2.92223, 1e-4);
    proche(r.deltaQ, 6.62593, 1e-4);
    proche(r.deltaTotal, 23.2287, 1e-4);
    proche(r.frequence, 7.66019, 1e-4);
  });

  it('construction etayee (gA = 0) : pas de fleche de l acier seul', () => {
    const r = verifierEls(pleine(), { ...charges, gA: 0 });
    expect(r.deltaA).toBe(0);
    proche(r.deltaTotal, 2.95894 + 6.86197, 1e-4);
  });

  it('refus des charges negatives et du fluage negatif, messages en francais', () => {
    expect(() => verifierEls(pleine(), { ...charges, q: -1 })).toThrow(/q/);
    expect(() => verifierEls(pleine(), { ...charges, phi: -1 })).toThrow(/fluage|φ|phi/);
  });
});
