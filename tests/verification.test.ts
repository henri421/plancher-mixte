// Tests d'acceptation (PLAN-E6.md, T1). A ne pas modifier par l'executant.
// verifierPlancher assemble les verifications du noyau pour l'application : charges surfaciques -> lineiques,
// combinaison ELU, phase de construction (non etayee), ELS. Les sous-resultats doivent etre ceux des fonctions
// du noyau appelees directement : aucune verification n'est recodee (CONVENTIONS.md, V0).
import { describe, expect, it } from 'vitest';
import {
  cisaillementLongitudinal,
  largeurEfficace,
  momentPlastique,
  momentResistant,
  phaseConstruction,
  resistanceGoujon,
  tranchantPlastique,
  verifierEls,
  verifierPlancher,
  CONSTANTES_PLANCHER,
  type ChargesPlancher,
  type DonneesPoutreMixte,
} from '../src/index';

const cas1 = (): DonneesPoutreMixte => ({
  profil: 'IPE 300',
  nuance: 'S355',
  portee: 8,
  entraxe: 3,
  dalle: { type: 'pleine', hc: 120 },
  fck: 25,
  goujons: { d: 19, hsc: 100, fu: 450, nDemiPortee: 20 },
});
const charges = (p: Partial<ChargesPlancher> = {}): ChargesPlancher => ({
  gDalle: 3, gFinitions: 1.5, q: 3, qConstruction: 0.75, phi: 2, etaye: false, maintenu: false, ...p,
});
// IPE 300 : A = 5 381,2 mm2 (voir tests/mixte.test.ts) ; acier 78,5 kN/m3 -> g_a = 0,42242 kN/m.
const ga = 5381.2e-6 * 78.5;
const rel = (a: number, b: number): number => Math.abs(a - b) / Math.abs(b);

describe('T1 constantes sourcees', () => {
  it('gamma_G = 1,35, gamma_Q = 1,5, poids volumique de l acier 78,5 kN/m3, chacune avec sa source', () => {
    expect(CONSTANTES_PLANCHER.gammaG.valeur).toBe(1.35);
    expect(CONSTANTES_PLANCHER.gammaQ.valeur).toBe(1.5);
    expect(CONSTANTES_PLANCHER.poidsAcier.valeur).toBe(78.5);
    for (const c of Object.values(CONSTANTES_PLANCHER)) expect(c.source.length).toBeGreaterThan(10);
  });
});

describe('T1 charges et combinaison ELU', () => {
  it('lineiques : g_A = g_dalle e + g_a ; g = g_finitions e ; q = q e (kN/m)', () => {
    const r = verifierPlancher(cas1(), charges());
    expect(rel(r.charges.ga, ga)).toBeLessThan(1e-3);
    expect(rel(r.charges.gA, 3 * 3 + ga)).toBeLessThan(1e-3);
    expect(r.charges.g).toBeCloseTo(4.5, 12);
    expect(r.charges.q).toBeCloseTo(9, 12);
  });

  it('ELU mixte : q_Ed = 1,35 (g_A + g) + 1,5 q ; M_Ed = q_Ed L2/8 ; V_Ed = q_Ed L/2', () => {
    const r = verifierPlancher(cas1(), charges());
    const qEd = 1.35 * (r.charges.gA + r.charges.g) + 1.5 * r.charges.q;
    expect(r.charges.qEd).toBeCloseTo(qEd, 12);
    expect(r.MEd).toBeCloseTo((qEd * 64) / 8, 9);
    expect(r.VEd).toBeCloseTo((qEd * 8) / 2, 9);
  });
});

describe('T1 sous-resultats egaux aux fonctions du noyau', () => {
  it('b_eff, M_pl, goujon, M_Rd, V_pl, cisaillement longitudinal', () => {
    const d = cas1();
    const r = verifierPlancher(d, charges());
    expect(r.beff).toBe(largeurEfficace(d));
    expect(r.plastique).toEqual(momentPlastique(d));
    expect(r.goujon).toEqual(resistanceGoujon(d));
    expect(r.moment).toEqual(momentResistant(d));
    expect(r.VplRd).toBe(tranchantPlastique(d));
    expect(r.cisaillement).toEqual(cisaillementLongitudinal(d));
  });

  it('construction non etayee : acier seul sous 1,35 g_A + 1,5 q_c e, avec maintien et L_LT transmis', () => {
    const d = cas1();
    const c = charges({ maintenu: false, LLT: 4 });
    const r = verifierPlancher(d, c);
    const qc = 1.35 * r.charges.gA + 1.5 * 0.75 * 3;
    expect(r.construction).toEqual(phaseConstruction(d, { q: qc, maintenu: false, LLT: 4 }));
  });

  it('construction etayee : pas de phase acier seul (null) ; ELS avec tout le permanent sur la section mixte', () => {
    const d = cas1();
    const r = verifierPlancher(d, charges({ etaye: true }));
    expect(r.construction).toBeNull();
    expect(r.els).toEqual(verifierEls(d, { gA: 0, g: r.charges.gA + r.charges.g, q: r.charges.q, phi: 2 }));
  });

  it('ELS non etaye : g_A sur l acier seul, g a long terme, q a court terme', () => {
    const d = cas1();
    const r = verifierPlancher(d, charges());
    expect(r.els).toEqual(verifierEls(d, { gA: r.charges.gA, g: r.charges.g, q: r.charges.q, phi: 2 }));
  });
});

describe('T1 taux et verdict', () => {
  it('taux de flexion M_Ed/M_Rd, de tranchant V_Ed/V_pl,Rd ; verdict = tous les controles', () => {
    const r = verifierPlancher(cas1(), charges());
    expect(r.tauxFlexion).toBeCloseTo(r.MEd / r.moment.MRd, 12);
    expect(r.tauxTranchant).toBeCloseTo(r.VEd / r.VplRd, 12);
    const attendu = r.tauxFlexion <= 1 && r.tauxTranchant <= 1 && r.moment.connexionSuffisante
      && r.cisaillement.ecrasementOk && (r.construction === null || r.construction.verifie);
    expect(r.verifie).toBe(attendu);
  });

  it('charge d exploitation excessive : verdict faux par la flexion', () => {
    const r = verifierPlancher(cas1(), charges({ q: 40 }));
    expect(r.tauxFlexion).toBeGreaterThan(1);
    expect(r.verifie).toBe(false);
  });

  it('charges negatives ou non numeriques refusees en nommant la charge', () => {
    expect(() => verifierPlancher(cas1(), charges({ q: -1 }))).toThrow(/q/);
    expect(() => verifierPlancher(cas1(), charges({ gDalle: Number.NaN }))).toThrow(/dalle/);
  });
});
