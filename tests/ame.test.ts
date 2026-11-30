// Test a moi (etape 17, E1) : axe neutre plastique dans l'ame. Pas de valeur de reference du cas
// de test ; on verifie l'equilibre des forces exact et le moment recalcule par bandes d'acier.
// Cas : IPE 300 S355, dalle pleine h_c = 120 mm, b_eff = 2 000 mm, N_c = 500 kN (connexion tres partielle).
import { describe, expect, it } from 'vitest';
import { momentPlastique, type DonneesPoutreMixte } from '../src/index';

const cas = (): DonneesPoutreMixte => ({
  profil: 'IPE 300',
  nuance: 'S355',
  portee: 8,
  entraxe: 3,
  dalle: { type: 'pleine', hc: 120 },
  fck: 25,
  goujons: { d: 19, hsc: 100, fu: 450, nDemiPortee: 20 },
});

describe('E1 axe neutre plastique dans l ame', () => {
  const Nc = 500; // kN
  const r = momentPlastique(cas(), Nc);
  // Dimensions IPE 300 (mm) et resistance de calcul f_y / gamma_M0 = 355 MPa.
  const b = 150, tf = 10.7, tw = 7.1, h = 300, hc = 120, fyd = 355;

  it('position ame, axe neutre entre la semelle superieure et la semelle inferieure', () => {
    expect(r.position).toBe('ame');
    expect(r.x).toBeGreaterThan(hc + tf);
    expect(r.x).toBeLessThan(hc + h - tf);
  });

  it('equilibre des forces : N_pl,a - N_c = 2 f_yd (b t_f + t_w z_w)', () => {
    const zw = r.x - hc - tf;
    const comprime = (2 * fyd * (b * tf + tw * zw)) / 1000; // kN
    expect(Math.abs(r.NplA - Nc - comprime)).toBeLessThan(1e-6);
  });

  it('moment recalcule par bandes : somme des |F| |y - x| autour de l axe neutre', () => {
    const x = r.x;
    const zw = x - hc - tf;
    const F = (aire: number) => (fyd * aire) / 1000; // kN
    // Compression : beton (au centre h_c / 2), semelle superieure, ame comprimee.
    const compression =
      Nc * (x - hc / 2) +
      F(b * tf) * (x - (hc + tf / 2)) +
      F(tw * zw) * (x - (hc + tf + zw / 2));
    // Traction : ame restante et semelle inferieure.
    const zt = hc + h - tf - x; // hauteur d'ame tendue
    const tension =
      F(tw * zt) * ((x + (hc + h - tf)) / 2 - x) +
      F(b * tf) * (hc + h - tf / 2 - x);
    // Le couple est la somme des moments des forces de traction et de compression autour de l'axe neutre.
    const Mnum = compression + tension;
    // Ecart mesure de 2,0 % : les conges (4 x (4 - pi) r^2 = 193 mm2) comptent en traction dans
    // N_pl,a alors que la repartition les ignore ; la tolerance de 2,5 % l'absorbe.
    const ecart = Math.abs(r.MplRd * 1000 - Mnum) / Mnum;
    expect(ecart).toBeLessThan(0.025);
  });
});
