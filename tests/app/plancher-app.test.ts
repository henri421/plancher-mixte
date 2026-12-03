// Tests d'acceptation de l'application plancher-mixte (PLAN-E6.md, T2 a T4). Ecrits par Claude le 02/12/2026.
// Purs (aucun jsdom). A ne pas modifier par l'executant.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { constatsAffichage, definirLangue, texteVisible } from 'aedificium-ui';
import { verifierPlancher } from '../../src/index';
import { lireSaisie, relire, saisieParDefaut, serialiser, verifier, type Saisie } from '../../app/src/form';
import { coupeMixte } from '../../app/src/dessin';
import { noteDuCalcul } from '../../app/src/note';

const lire = (c: string): string => readFileSync(fileURLToPath(new URL(c, import.meta.url)), 'utf8');
const cartouche = { projet: 'P', element: 'E', date: '2026-12-02' };
function calcul(s: Saisie) {
  const l = lireSaisie(s);
  if (!l.ok) throw new Error(l.message);
  return l.calcul;
}
afterEach(() => definirLangue('fr'));

describe('T2 saisie', () => {
  it('par defaut : IPE 300 S355, 8 m, entraxe 3 m, dalle pleine 120 mm C25/30, goujons 19/100, 20 par demi-portee', () => {
    const s = saisieParDefaut();
    expect([s.profil, s.nuance, s.portee, s.entraxe, s.typeDalle, s.hc, s.fck]).toEqual(['IPE 300', 'S355', '8', '3', 'pleine', '120', '25']);
    expect([s.d, s.hsc, s.fu, s.nDemiPortee]).toEqual(['19', '100', '450', '20']);
    expect([s.gDalle, s.gFinitions, s.q, s.qConstruction, s.phi, s.etaye, s.maintenu, s.LLT]).toEqual(['3', '1,5', '3', '0,75', '2', false, false, '']);
  });

  it('lecture : donnees du noyau et charges, nombres a la francaise ; L_LT vide = portee', () => {
    const c = calcul(saisieParDefaut());
    expect(c.donnees).toEqual({
      profil: 'IPE 300', nuance: 'S355', portee: 8, entraxe: 3, dalle: { type: 'pleine', hc: 120 }, fck: 25,
      goujons: { d: 19, hsc: 100, fu: 450, nDemiPortee: 20 },
    });
    expect(c.charges).toEqual({ gDalle: 3, gFinitions: 1.5, q: 3, qConstruction: 0.75, phi: 2, etaye: false, maintenu: false });
  });

  it('bac collaborant : h_p, h_c, b_0, t, n_r lus', () => {
    const c = calcul({ ...saisieParDefaut(), typeDalle: 'bac', hp: '58', hc: '70', b0: '150', t: '0,88', nr: '1' });
    expect(c.donnees.dalle).toEqual({ type: 'bac', hp: 58, hc: 70, b0: 150, t: 0.88, nr: 1 });
  });

  it('refus nommant le champ ; profil inconnu refuse', () => {
    const l = lireSaisie({ ...saisieParDefaut(), portee: 'x' });
    expect(l.ok).toBe(false);
    if (!l.ok) expect(l.message).toMatch(/[Pp]ortée/);
    expect(lireSaisie({ ...saisieParDefaut(), profil: 'IPE 999' }).ok).toBe(false);
  });

  it('fichier : serialiser puis relire redonne la saisie ; un fichier d un autre outil est refuse', () => {
    const s = { ...saisieParDefaut(), q: '5' };
    expect(relire(serialiser(s))).toEqual(s);
    expect(() => relire(JSON.stringify({ format: 'radier/1' }))).toThrow();
  });
});

describe('T2 calcul', () => {
  it('verifier = verifierPlancher du noyau, sans recalcul', () => {
    const c = calcul(saisieParDefaut());
    expect(verifier(c)).toEqual(verifierPlancher(c.donnees, c.charges));
  });
});

describe('T3 coupe et note', () => {
  it('coupe : un SVG avec la dalle, le profil, l axe neutre plastique et les deux diagrammes de contraintes', () => {
    const c = calcul(saisieParDefaut());
    const svg = coupeMixte(c, verifier(c));
    expect(svg.startsWith('<svg')).toBe(true);
    for (const role of ['dalle', 'profil', 'axe-plastique', 'contraintes-plastiques', 'contraintes-elastiques']) {
      expect(svg).toContain(`data-role="${role}"`);
    }
  });

  it('note : entrees, b_eff, M_pl,Rd, P_Rd, eta, M_Rd, V_pl,Rd, construction, ELS et verdict, avec les sources', () => {
    const c = calcul(saisieParDefaut());
    const texte = texteVisible(noteDuCalcul(c, verifier(c), cartouche));
    // texteVisible aplatit les indices : b<sub>eff</sub> se lit « beff ».
    for (const s of ['beff', 'Mpl,Rd', 'PRd', 'η', 'MRd', 'Vpl,Rd', 'Mb,Rd', 'δ', 'EN 1994-1-1']) expect(texte).toContain(s);
    expect(constatsAffichage(texte)).toEqual([]);
  });

  it('note anglaise : rien de francais visible', () => {
    definirLangue('en');
    const c = calcul(saisieParDefaut());
    const texte = texteVisible(noteDuCalcul(c, verifier(c), cartouche));
    expect(texte).not.toMatch(/[àâçéèêëîïôûùüÿœ]/i);
    expect(texte).toContain('EN 1994-1-1');
  });
});

describe('T4 pages', () => {
  it('pages FR et EN : memes champs de saisie, langue declaree', () => {
    const fr = lire('../../app/index.html');
    const en = lire('../../app/en/index.html');
    const champs = (h: string): string[] => [...h.matchAll(/data-champ="([^"]+)"/g)].map((m) => m[1]).sort();
    expect(champs(fr)).toEqual(champs(en));
    expect(fr).toContain('lang="fr"');
    expect(en).toContain('lang="en"');
    for (const k of Object.keys(saisieParDefaut())) expect(champs(fr)).toContain(k);
  });
});
