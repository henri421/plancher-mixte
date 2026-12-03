/** Presentation du resultat : cartes de verification, tableaux des entrees. Mise en forme pure : aucun calcul. */

import { echapper, type LigneResultat, nombreAffiche, notationHtml, tauxAffiche } from 'aedificium-ui';
import type { Calcul, Resultat } from './form';
import { phrase, textes } from './textes';

const aff = (v: number, d: number): string => (Number.isFinite(v) ? nombreAffiche(v, d) : textes().vue.nonCalculable);
const texte = (s: string): string => notationHtml(phrase(s));

function largeur(v: number): string {
  if (Number.isNaN(v)) return '0';
  if (!Number.isFinite(v)) return v > 0 ? '100' : '0';
  return String(Math.min(100, Math.max(0, Math.round(v * 1000) / 10)));
}

/** Ligne d'entree : le libelle du champ perd son unite entre parentheses, deja portee par la valeur. */
const ligne = (symbole: string, libelle: string, valeur: string): LigneResultat => ({ symbole, libelle: libelle.replace(/\s*\([^)]*\)$/, ''), valeur });

// ---------------------------------------------------------------------------------------------
// Entrees (notes, classeur)
// ---------------------------------------------------------------------------------------------

export function entreesParSection(c: Calcul): Record<'geometrie' | 'materiaux' | 'charges', LigneResultat[]> {
  const d = c.donnees;
  const s = c.charges;
  const ch = textes().refus.champs;
  const geometrie = [
    ligne('', textes().dessin.profil, d.profil),
    ligne('', textes().note.libelles.nuance, d.nuance),
    ligne('L', ch.portee, `${aff(d.portee, 2)} m`),
    ligne('e', ch.entraxe, `${aff(d.entraxe, 2)} m`),
    ...(d.dalle.type === 'pleine'
      ? [ligne('h_c', ch.hc, `${aff(d.dalle.hc, 0)} mm`)]
      : [
        ligne('h_p', ch.hp, `${aff(d.dalle.hp, 0)} mm`),
        ligne('h_c', ch.hc, `${aff(d.dalle.hc, 0)} mm`),
        ligne('b_0', ch.b0, `${aff(d.dalle.b0, 0)} mm`),
        ligne('t', ch.t, `${aff(d.dalle.t, 2)} mm`),
        ligne('n_r', ch.nr, aff(d.dalle.nr, 0)),
      ]),
  ];
  const materiaux = [
    ligne('f_ck', ch.fck, `${aff(d.fck, 0)} MPa`),
    ligne('d', ch.d, `${aff(d.goujons.d, 0)} mm`),
    ligne('h_sc', ch.hsc, `${aff(d.goujons.hsc, 0)} mm`),
    ligne('f_u', ch.fu, `${aff(d.goujons.fu, 0)} MPa`),
    ligne('n', ch.nDemiPortee, aff(d.goujons.nDemiPortee, 0)),
  ];
  const charges = [
    ligne('g_dalle', ch.gDalle, `${aff(s.gDalle, 2)} kPa`),
    ligne('g_finitions', ch.gFinitions, `${aff(s.gFinitions, 2)} kPa`),
    ligne('q', ch.q, `${aff(s.q, 2)} kPa`),
    ligne('q_c', ch.qConstruction, `${aff(s.qConstruction, 2)} kPa`),
    ligne('φ', ch.phi, aff(s.phi, 2)),
    ligne('', textes().note.libelles.etaye, s.etaye ? textes().note.libelles.oui : textes().note.libelles.non),
    ligne('', textes().note.libelles.maintien, s.maintenu ? textes().note.libelles.oui : textes().note.libelles.non),
    ...(s.LLT === undefined ? [] : [ligne('L_LT', ch.LLT, `${aff(s.LLT, 2)} m`)]),
  ];
  return { geometrie, materiaux, charges };
}

// ---------------------------------------------------------------------------------------------
// Verdicts
// ---------------------------------------------------------------------------------------------

interface Carte { titre: string; clause: string; corps: string; controle: number | null; gouvernant: boolean; verification: string }

function rendreCarte(c: Carte): string {
  const classes = ['verdict'];
  if (c.controle === null) classes.push('constat');
  else if (c.controle > 1) classes.push('depasse');
  const badge = c.gouvernant ? ` <span class="badge">${textes().vue.gouvernant}</span>` : '';
  const barre = c.controle === null ? '' : `<div class="jauge"><i style="width:${largeur(c.controle)}%"></i></div><span class="taux">${tauxAffiche(c.controle)}</span>`;
  return `<div class="${classes.join(' ')}" data-verification="${echapper(c.verification)}">` +
    `<h3><span>${c.titre}${badge}</span><span class="clause">${echapper(c.clause)}</span></h3>${barre}<p>${c.corps}</p></div>`;
}

export function verdictsHtml(_c: Calcul, r: Resultat): string {
  const v = textes().vue;
  const e = textes().note.clauses;
  const gouv = (nom: string): boolean => {
    const taux = [
      { nom: v.flexion, t: r.tauxFlexion },
      { nom: v.tranchant, t: r.tauxTranchant },
      { nom: v.cisaillement, t: r.cisaillement.vEd / r.cisaillement.vRdMax },
      ...(r.construction === null ? [] : [{ nom: v.construction, t: r.construction.tauxFlexion }]),
    ];
    const max = taux.reduce((a, b) => (b.t > a.t ? b : a));
    return max.nom === nom;
  };
  const cartes: string[] = [];
  cartes.push(rendreCarte({
    titre: echapper(v.flexion), clause: e.plastique, verification: v.flexion, gouvernant: gouv(v.flexion),
    corps: texte(v.flexionCorps(aff(r.MEd, 1), aff(r.moment.MRd, 1), tauxAffiche(r.tauxFlexion))),
    controle: r.tauxFlexion,
  }));
  cartes.push(rendreCarte({
    titre: echapper(v.tranchant), clause: e.tranchant, verification: v.tranchant, gouvernant: gouv(v.tranchant),
    corps: texte(v.tranchantCorps(aff(r.VEd, 1), aff(r.VplRd, 1), tauxAffiche(r.tauxTranchant))),
    controle: r.tauxTranchant,
  }));
  const m = r.moment;
  cartes.push(rendreCarte({
    titre: echapper(v.connexion), clause: e.connexion, verification: v.connexion, gouvernant: false,
    corps: m.connexionSuffisante ? texte(v.connexionCorps(aff(m.eta, 3), aff(m.etaMin, 3))) : texte(v.connexionNon(aff(m.eta, 3), aff(m.etaMin, 3))),
    controle: null,
  }));
  const ci = r.cisaillement;
  const tauxCi = ci.vEd / ci.vRdMax;
  cartes.push(rendreCarte({
    titre: echapper(v.cisaillement), clause: e.cisaillement, verification: v.cisaillement, gouvernant: gouv(v.cisaillement),
    corps: ci.ecrasementOk ? texte(v.cisaillementCorps(aff(ci.vEd, 2), aff(ci.vRdMax, 2))) : texte(v.cisaillementNon(aff(ci.vEd, 2), aff(ci.vRdMax, 2))),
    controle: tauxCi,
  }));
  if (r.construction === null) {
    cartes.push(rendreCarte({
      titre: echapper(v.construction), clause: e.construction, verification: v.construction, gouvernant: false,
      corps: echapper(v.constructionEtayee), controle: null,
    }));
  } else {
    const k = r.construction;
    cartes.push(rendreCarte({
      titre: echapper(v.construction), clause: e.construction, verification: v.construction, gouvernant: gouv(v.construction),
      corps: texte(v.constructionCorps(aff(k.MEd, 1), aff(k.MbRd, 1), tauxAffiche(k.tauxFlexion))),
      controle: k.tauxFlexion,
    }));
  }
  const s = r.els;
  cartes.push(rendreCarte({
    titre: echapper(v.els), clause: '', verification: v.els, gouvernant: false,
    corps: `${texte(v.elsCorps(aff(s.deltaTotal, 2), aff(s.rapport, 0), aff(s.n0, 2)))}<br>${echapper(v.elsConstat)}`,
    controle: null,
  }));
  const tous = r.verifie;
  return `<div class="synthese ${tous ? 'ok' : 'depasse'}"><b>${echapper(tous ? v.lisibilite : v.nonSatisfait)}</b></div>` + cartes.join('');
}

export const messageDErreur = (e: unknown): string => phrase(e instanceof Error ? e.message : String(e));
