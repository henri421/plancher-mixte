// Tests d'acceptation de la tache E4 (etape 17) : phase de construction (acier seul, non etaye) et
// interaction moment-tranchant de la section mixte. A ne pas modifier.
//
// IPE 300 S355 de sections-ec3 : A = 5 380,07 mm2, W_pl = 628 198 mm3, I_z = 6 037 769 mm4,
// I_t = 201 185 mm4, I_w = 1,25934 x 10^11 mm6. A_v = A - 2 b t_f + (t_w + 2 r) t_f = 2 567,04 mm2.
import { describe, expect, it } from 'vitest';
import { momentPlastique, momentPlastiqueSousTranchant, phaseConstruction, type DonneesPoutreMixte } from '../src/index';

const proche = (x: number, attendu: number, rel: number) =>
  expect(Math.abs(x - attendu) / Math.abs(attendu)).toBeLessThanOrEqual(rel);

const cas1 = (): DonneesPoutreMixte => ({
  profil: 'IPE 300',
  nuance: 'S355',
  portee: 8,
  entraxe: 3,
  dalle: { type: 'pleine', hc: 120 },
  fck: 25,
  goujons: { d: 19, hsc: 100, fu: 450, nDemiPortee: 40 },
});

describe('E4 phase de construction : acier seul sous le beton frais (ELU)', () => {
  it('semelle superieure maintenue (bac fixe) : M_Ed = 48 kN.m, M_b,Rd = M_pl,a,Rd = 223,0 kN.m', () => {
    // q = 6 kN/m, L = 8 m : M_Ed = 6 x 64 / 8 = 48 kN.m ; V_Ed = 24 kN.
    // M_pl,a,Rd = 628 198 x 355 = 223,01 kN.m ; V_pl,a,Rd = 2 567,04 x 355 / sqrt(3) = 526,14 kN.
    const r = phaseConstruction(cas1(), { q: 6, maintenu: true });
    proche(r.MEd, 48, 1e-9);
    proche(r.VEd, 24, 1e-9);
    proche(r.MplaRd, 223.01, 1e-3);
    proche(r.VplRd, 526.14, 1e-3);
    expect(r.chiLT).toBe(1);
    expect(r.Mcr).toBeNull();
    proche(r.MbRd, 223.01, 1e-3);
    proche(r.tauxFlexion, 48 / 223.01, 1e-3);
    proche(r.tauxTranchant, 24 / 526.14, 1e-3);
    expect(r.verifie).toBe(true);
  });

  it('non maintenue sur 8 m : deversement par sections-ec3 (M_cr = 57,8 kN.m, M_b,Rd = 57,8 kN.m)', () => {
    // M_cr (ENV 1993-1-1 annexe F, C1 = 1,132, C2 = 0,459, charge sur la semelle superieure z_g = 150 mm) :
    // pi^2 E I_z / L^2 = 195,53 kN ; M_cr = 1,132 x 195,53 x (sqrt(I_w/I_z + L^2 G I_t/(pi^2 E I_z) + 68,85^2) - 68,85)
    // = 57,74 kN.m avec G = 80 770 MPa (57,82 avec le G de sections-ec3). lambda_LT = 1,964, courbe b :
    // chi_LT = 0,259 = 1/lambda_LT^2 (plafond) : M_b,Rd = M_cr = 57,82 kN.m. Taux 48 / 57,82 = 0,830.
    const r = phaseConstruction(cas1(), { q: 6, maintenu: false });
    proche(r.Mcr ?? 0, 57.78, 3e-3);
    proche(r.chiLT, 0.25926, 2e-3);
    proche(r.MbRd, 57.817, 2e-3);
    proche(r.tauxFlexion, 0.8302, 3e-3);
    expect(r.verifie).toBe(true);
  });

  it('maintiens a mi-portee (L_LT = 4 m) : M_cr = 129,8 kN.m, M_b,Rd = 117,2 kN.m', () => {
    // Meme expression avec L = 4 000 mm : M_cr = 129,70 (G = 80 770) ou 129,82 (sections-ec3).
    // lambda_LT = 1,311, chi_LT = 0,5255, f = 0,9856 : M_b,Rd = 117,19 kN.m.
    const r = phaseConstruction(cas1(), { q: 6, maintenu: false, LLT: 4 });
    proche(r.Mcr ?? 0, 129.76, 3e-3);
    proche(r.MbRd, 117.19, 2e-3);
  });

  it('charge trop forte : non verifie', () => {
    // q = 8 kN/m sur 8 m non maintenue : M_Ed = 64 > 57,82.
    expect(phaseConstruction(cas1(), { q: 8, maintenu: false }).verifie).toBe(false);
  });

  it('refus : q negatif, L_LT nul ou superieur a la portee', () => {
    expect(() => phaseConstruction(cas1(), { q: -1, maintenu: true })).toThrow(/q/);
    expect(() => phaseConstruction(cas1(), { q: 6, maintenu: false, LLT: 0 })).toThrow(/L_LT/);
    expect(() => phaseConstruction(cas1(), { q: 6, maintenu: false, LLT: 9 })).toThrow(/L_LT/);
  });
});

describe('E4 interaction moment-tranchant de la section mixte (connexion complete)', () => {
  it('V_Ed <= 0,5 V_pl,a,Rd : pas de reduction, M = M_pl,Rd = 451,3 kN.m', () => {
    const r = momentPlastiqueSousTranchant(cas1(), 200);
    expect(r.rho).toBe(0);
    proche(r.MplRdV, momentPlastique(cas1()).MplRd, 1e-9);
    proche(r.MplRdV, 451.31, 2e-3);
  });

  it('V_Ed = 400 kN : rho = 0,2709, M_pl,Rd,V = 400,2 kN.m', () => {
    // rho = (2 x 400 / 526,14 - 1)^2 = 0,27093. f_yd reduite a (1 - rho) f_yd sur A_v, centree sur l'acier :
    // N_a = 355 (5 380,07 - 0,27093 x 2 567,04) = 1 663,02 kN ; x = 1 663 025 / (14,167 x 2 000) = 58,69 mm
    // (dans la dalle) ; M = 1 663,02 x (270 - 29,35) = 400,21 kN.m.
    const r = momentPlastiqueSousTranchant(cas1(), 400);
    proche(r.rho, 0.27093, 1e-3);
    proche(r.MplRdV, 400.21, 2e-3);
    expect(r.position).toBe('dalle');
  });

  it('refus : V_Ed > V_pl,a,Rd, ou axe neutre reduit hors de la dalle', () => {
    expect(() => momentPlastiqueSousTranchant(cas1(), 600)).toThrow(/V_pl/);
    // Dalle de 60 mm, entraxe 2 m, portee 6 m : l'axe neutre est dans la semelle, hors domaine de E4.
    const mince = { ...cas1(), portee: 6, entraxe: 2, dalle: { type: 'pleine' as const, hc: 60 } };
    expect(() => momentPlastiqueSousTranchant(mince, 400)).toThrow(/dalle/);
  });
});
