/**
 * Note de calcul commune de la suite (`noteDeCalculHtml` d'aedificium-ui). PUR : aucun calcul ici ; les
 * nombres sont ceux du noyau, les coefficients ceux de COEFFICIENTS et CONSTANTES_PLANCHER, avec leur source.
 * Retourne le HTML complet de la note (feuille imprimable), prete a telecharger.
 */

import { langueCourante, noteDeCalculHtml, nombreAffiche, tauxAffiche, type ElementNote, type LigneResultat, type NoteDeCalcul, type VerificationNote } from 'aedificium-ui';
import { aireCisaillement, COEFFICIENTS, CONSTANTES_PLANCHER } from '../../src/index';
import type { Calcul, Resultat } from './form';
import { coupeMixte } from './dessin';
import { STYLES_TRACE } from './export';
import { textes } from './textes';
import { entreesParSection } from './vue';
import { VERSION_OUTIL } from './version';

const NORMES = 'EN 1994-1-1, EN 1990, EN 1993-1-1';

/** Symboles des coefficients affiches dans la note, par cle du noyau. */
const SYMBOLES: Record<string, string> = {
  gammaC: 'γ_c', gammaS: 'γ_s', gammaM0: 'γ_M0', gammaV: 'γ_v', alphaCompression: 'α_cc', kAcier: 'k_s', kBeton: 'k_c',
  etaVpl: 'η', connexionMini: 'η_min', kt0: 'k_t0', ktMaxNr1ToleFine: 'k_t,max', ktMaxNr1ToleEpaisse: 'k_t,max',
  ktMaxNr2ToleFine: 'k_t,max', ktMaxNr2ToleEpaisse: 'k_t,max', modeleTreillis: 'θ', nu: 'ν',
  gammaG: 'γ_G', gammaQ: 'γ_Q', poidsAcier: 'γ_acier',
};

const bloc = (titre: string, lignes: LigneResultat[]): ElementNote => ({ type: 'bloc', bloc: { titre, lignes, note: null } });
const f = (v: number, d: number): string => (Number.isFinite(v) ? nombreAffiche(v, d) : '—');
const ligne = (symbole: string, libelle: string, valeur: string): LigneResultat => ({ symbole, libelle, valeur });

/** Source affichee : la clause complete en francais ; en anglais, la clause seule (les descriptions du noyau sont francaises). */
const source = (s: string): string => (langueCourante() === 'en' ? s.split(',')[0] : s);

/** Une etape de calcul : formule, valeurs substituees, resultat, clause. */
const etape = (formule: string, substituee: string, resultat: string, clause?: string): ElementNote =>
  ({ type: 'etape', formule, substituee, resultat, clause });

/** Objet de la note (sections, verifications) : il sert au HTML et au PDF. */
export function noteDuCalculObjet(c: Calcul, r: Resultat, cartouche: { projet: string; element: string; date: string }): NoteDeCalcul {
  const t = textes();
  const n = t.note;
  const d = c.donnees;
  const e = entreesParSection(c);
  const pl = r.plastique;
  const mr = r.moment;
  const els = r.els;
  const L = d.portee;
  const lignesCoefficients = [
    ...Object.entries(COEFFICIENTS).map(([cle, x]) => ({ cle, valeur: x.valeur, source: x.source })),
    ...Object.entries(CONSTANTES_PLANCHER).map(([cle, x]) => ({ cle, valeur: x.valeur, source: x.source })),
  ].map((x) => ligne(SYMBOLES[x.cle] ?? x.cle, source(x.source), f(x.valeur, 3)));

  const charges = bloc(n.titreChargesLineiques, [
    ligne('g_a', n.libelles.ga, `${f(r.charges.ga, 3)} kN/m`),
    ligne('g_A', n.libelles.gA, `${f(r.charges.gA, 3)} kN/m`),
    ligne('g', n.libelles.g, `${f(r.charges.g, 3)} kN/m`),
    ligne('q', n.libelles.q, `${f(r.charges.q, 3)} kN/m`),
    ligne('q_Ed', n.libelles.qEd, `${f(r.charges.qEd, 3)} kN/m`),
  ]);

  const calculs: ElementNote[] = [
    { type: 'texte', texte: n.titreCalculs },
    etape('b_eff = 2 b_e1, b_e1 = min(L/8 ; e/2)', `min(${f((L * 1000) / 8, 0)} ; ${f((d.entraxe * 1000) / 2, 0)}) mm`, `${f(r.beff, 0)} mm`, source(n.clauses.plastique)),
    etape('M_pl,Rd', `N_c,max = ${f(pl.NcMax, 1)} kN ; N_pl,a = ${f(pl.NplA, 1)} kN ; x = ${f(pl.x, 1)} mm`, `${f(pl.MplRd, 1)} kN·m`, source(n.clauses.plastique)),
    etape('P_Rd = k_t min(P_Rd,s ; P_Rd,c)', `P_Rd,s = ${f(r.goujon.PRdAcier, 1)} kN ; P_Rd,c = ${f(r.goujon.PRdBeton, 1)} kN ; k_t = ${f(r.goujon.kt, 3)}`, `${f(r.goujon.PRd, 1)} kN`, source(n.clauses.goujon)),
    etape('η = n P_Rd / N_c,f', `n = ${d.goujons.nDemiPortee} ; N_c,f = ${f(Math.min(pl.NcMax, pl.NplA), 1)} kN`, `η = ${f(mr.eta, 3)} ; η_min = ${f(mr.etaMin, 3)}`, source(n.clauses.connexion)),
    etape('M_Rd = M_pl,a,Rd + η (M_pl,Rd − M_pl,a,Rd)', `M_pl,a,Rd = ${f(mr.MplaRd, 1)} kN·m ; M_pl,Rd = ${f(mr.MplRd, 1)} kN·m`, `${f(mr.MRd, 1)} kN·m`, source(n.clauses.plastique)),
    etape('M_Ed = q_Ed L² / 8', `q_Ed = ${f(r.charges.qEd, 2)} kN/m ; L = ${f(L, 2)} m`, `${f(r.MEd, 1)} kN·m`, 'EN 1990, eq. 6.10'),
    etape('M_Ed / M_Rd', `${f(r.MEd, 1)} / ${f(mr.MRd, 1)}`, tauxAffiche(r.tauxFlexion), source(n.clauses.plastique)),
    etape('V_pl,Rd = A_v f_yd / √3', `A_v = ${f(aireCisaillement(d).Av, 0)} mm² ; f_yd = ${f(aireCisaillement(d).fyd, 1)} MPa`, `${f(r.VplRd, 1)} kN`, source(n.clauses.tranchant)),
    etape('V_Ed = q_Ed L / 2', `q_Ed = ${f(r.charges.qEd, 2)} kN/m ; L = ${f(L, 2)} m`, `${f(r.VEd, 1)} kN`, 'EN 1990, eq. 6.10'),
    etape('V_Ed / V_pl,Rd', `${f(r.VEd, 1)} / ${f(r.VplRd, 1)}`, tauxAffiche(r.tauxTranchant), source(n.clauses.tranchant)),
    etape('v_Ed = N_c,transmis / (h_f L/2)', `N_c,transmis = ${f(r.cisaillement.NcTransmis, 1)} kN ; h_f = ${f(r.cisaillement.hf, 0)} mm`, `${f(r.cisaillement.vEd, 2)} MPa ; v_Rd,max = ${f(r.cisaillement.vRdMax, 2)} MPa`, source(n.clauses.cisaillement)),
    etape('A_sf / s_f = v_Ed h_f / (f_yd cot θ)', `cot θ = 2 ; f_yk = 500 MPa`, `${f(r.cisaillement.AsfSurSf, 0)} mm²/m`, source(n.clauses.cisaillement)),
  ];
  if (r.construction !== null) {
    const k = r.construction;
    calculs.push({ type: 'texte', texte: n.titreConstruction });
    calculs.push(etape('M_Ed = q L² / 8 (acier seul)', `q = ${f(r.charges.qEd, 2)} kN/m (1,35 g_A + 1,5 q_c)`, `${f(k.MEd, 1)} kN·m`, 'EN 1990, eq. 6.10'));
    calculs.push(etape('M_b,Rd = χ_LT M_pl,a,Rd', `χ_LT = ${f(k.chiLT, 3)} ; M_pl,a,Rd = ${f(k.MplaRd, 1)} kN·m`, `${f(k.MbRd, 1)} kN·m`, source(n.clauses.construction)));
    calculs.push(etape('M_Ed / M_b,Rd', `${f(k.MEd, 1)} / ${f(k.MbRd, 1)}`, tauxAffiche(k.tauxFlexion), source(n.clauses.construction)));
  }
  calculs.push({ type: 'texte', texte: n.titreService });
  calculs.push(etape('δ = 5 q L⁴ / (384 E I)', `n_0 = ${f(els.n0, 2)} ; n_L = ${f(els.nL, 2)} ; I_0 = ${f(els.I0, 0)} mm⁴ ; I_L = ${f(els.IL, 0)} mm⁴`, `δ_tot = ${f(els.deltaTotal, 2)} mm ; L/δ = ${f(els.rapport, 0)}`));
  calculs.push(etape('f = 18 / √δ(g_A + g)', `δ(g_A + g) = ${f(els.deltaFrequence, 2)} mm`, `${f(els.frequence, 2)} Hz`));

  const verifications: VerificationNote[] = [
    { nom: t.vue.flexion, taux: r.tauxFlexion, ok: r.tauxFlexion <= 1, clause: source(n.clauses.plastique) },
    { nom: t.vue.tranchant, taux: r.tauxTranchant, ok: r.tauxTranchant <= 1, clause: source(n.clauses.tranchant) },
    { nom: t.vue.connexion, taux: null, ok: mr.connexionSuffisante, clause: source(n.clauses.connexion) },
    { nom: t.vue.cisaillement, taux: r.cisaillement.vEd / r.cisaillement.vRdMax, ok: r.cisaillement.ecrasementOk, clause: source(n.clauses.cisaillement) },
  ];
  if (r.construction !== null) {
    verifications.push({ nom: t.vue.construction, taux: r.construction.tauxFlexion, ok: r.construction.verifie, clause: source(n.clauses.construction) });
  }

  const note: NoteDeCalcul = {
    cartouche: {
      version: VERSION_OUTIL,
      projet: cartouche.projet,
      element: cartouche.element.trim() === '' ? n.element : cartouche.element,
      date: cartouche.date,
      norme: NORMES,
      outil: 'plancher-mixte',
    },
    sections: {
      geometrie: [bloc(n.titreEntrees, e.geometrie), { type: 'figure', svg: coupeMixte(c, r) }],
      materiaux: [bloc(n.titreEntrees, e.materiaux)],
      hypotheses: [{ type: 'liste', items: [...n.hypotheses] }],
      charges: [bloc(n.titreEntrees, e.charges), charges],
      combinaisons: [{ type: 'texte', texte: n.combinaisons }, bloc(n.coefficients, lignesCoefficients)],
      calculs,
    },
    verifications,
    avertissements: r.construction === null ? [t.vue.constructionEtayee] : [],
  };
  return note;
}

/** HTML complet de la note, feuille imprimable : les styles de la coupe y sont inclus. */
export function noteDuCalcul(c: Calcul, r: Resultat, cartouche: { projet: string; element: string; date: string }): string {
  return noteDeCalculHtml(noteDuCalculObjet(c, r, cartouche), STYLES_TRACE);
}
