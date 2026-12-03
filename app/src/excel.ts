/**
 * Classeur Excel du calcul de poutre mixte (fiche 11.3, mode Valeurs). Module PUR : les donnees viennent du
 * calcul, les resultats du noyau sont ecrits en VALEURS FIGEES, les verifications renvoient aux noms
 * (sollicitation et resistance). La mise en page est celle d'aedificium-ui (`classeurDeCalcul`).
 * Libelles dans la langue courante de la page.
 */

import {
  classeurDeCalcul,
  langueCourante,
  nomDeFichierXlsx,
  type CartoucheXlsx,
  type ClasseurCalcul,
  type GroupeXlsx,
  type LigneCalculXlsx,
  type LigneDonneeXlsx,
  type VerificationXlsx,
} from 'aedificium-ui';
import type { Calcul, Resultat } from './form';
import { VERSION_OUTIL } from './version';

export const TYPE_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const en = (): boolean => langueCourante() === 'en';
const l = (fr: string, anglais: string): string => (en() ? anglais : fr);
const fini = (v: number): boolean => Number.isFinite(v);

const donnee = (grandeur: string, symbole: string, valeur: number, unite: string, nom?: string, decimales = 3, source?: string): LigneDonneeXlsx =>
  ({ grandeur, symbole, nom, valeur, unite, decimales, source });
const texte = (grandeur: string, valeur: string): LigneDonneeXlsx => ({ grandeur, symbole: '', valeur, unite: '' });
const fige = (grandeur: string, symbole: string, nom: string, valeur: number, unite: string, clause?: string, decimales = 2): LigneCalculXlsx =>
  ({ grandeur, symbole, nom, valeur, unite, clause, decimales });

function donneesDuClasseur(c: Calcul): GroupeXlsx<LigneDonneeXlsx>[] {
  const d = c.donnees;
  const s = c.charges;
  const geometrie: LigneDonneeXlsx[] = [
    texte(l('Profil', 'Section'), d.profil),
    texte(l('Nuance', 'Grade'), d.nuance),
    donnee(l('Portée L', 'Span L'), 'L', d.portee, 'm', 'L'),
    donnee(l('Entraxe', 'Spacing'), 'e', d.entraxe, 'm', 'e'),
  ];
  if (d.dalle.type === 'pleine') geometrie.push(donnee(l('Épaisseur de dalle', 'Slab thickness'), 'h_c', d.dalle.hc, 'mm', 'h_c', 0));
  else {
    geometrie.push(donnee(l('Hauteur des nervures', 'Rib height'), 'h_p', d.dalle.hp, 'mm', 'h_p', 0));
    geometrie.push(donnee(l('Béton au-dessus du bac', 'Concrete above sheeting'), 'h_c', d.dalle.hc, 'mm', 'h_c', 0));
    geometrie.push(donnee(l('Largeur moyenne des nervures', 'Average rib width'), 'b_0', d.dalle.b0, 'mm', 'b_0', 0));
    geometrie.push(donnee(l('Épaisseur de tôle', 'Sheet thickness'), 't', d.dalle.t, 'mm', 't', 2));
    geometrie.push(donnee(l('Goujons par nervure', 'Studs per rib'), 'n_r', d.dalle.nr, '-', 'n_r', 0));
  }
  return [
    { titre: l('Géométrie', 'Geometry'), lignes: geometrie },
    {
      titre: l('Matériaux et connecteurs', 'Materials and connectors'),
      lignes: [
        donnee(l('Béton, f_ck', 'Concrete, f_ck'), 'f_ck', d.fck, 'MPa', 'f_ck', 0),
        donnee(l('Diamètre du goujon', 'Stud diameter'), 'd', d.goujons.d, 'mm', 'd_goujon', 0),
        donnee(l('Hauteur du goujon', 'Stud height'), 'h_sc', d.goujons.hsc, 'mm', 'h_sc', 0),
        donnee(l('Résistance du goujon', 'Stud strength'), 'f_u', d.goujons.fu, 'MPa', 'f_u', 0),
        donnee(l('Goujons par demi-portée', 'Studs per half-span'), 'n', d.goujons.nDemiPortee, '-', 'n_goujons', 0),
      ],
    },
    {
      titre: l('Charges surfaciques', 'Surface loads'),
      lignes: [
        donnee(l('Poids de la dalle', 'Slab self-weight'), 'g_dalle', s.gDalle, 'kPa', 'g_dalle', 2),
        donnee(l('Charges permanentes', 'Superimposed dead load'), 'g_finitions', s.gFinitions, 'kPa', 'g_fin', 2),
        donnee(l('Exploitation', 'Imposed load'), 'q', s.q, 'kPa', 'q_surf', 2),
        donnee(l('Charge de construction', 'Construction load'), 'q_c', s.qConstruction, 'kPa', 'q_c', 2),
        donnee(l('Fluage', 'Creep'), 'φ', s.phi, '-', 'phi', 2),
      ],
    },
  ];
}

function calculDuClasseur(r: Resultat): GroupeXlsx<LigneCalculXlsx>[] {
  const groupes: GroupeXlsx<LigneCalculXlsx>[] = [];
  const pousser = (titre: string, lignes: Array<LigneCalculXlsx | null>): void => {
    const ok = lignes.filter((x): x is LigneCalculXlsx => x !== null && fini(x.valeur));
    if (ok.length > 0) groupes.push({ titre, lignes: ok });
  };
  pousser(l('Charges de calcul', 'Design loads'), [
    fige(l('Charge permanente acier seul', 'Steel alone'), 'g_a', 'g_a', r.charges.ga, 'kN/m', undefined, 3),
    fige(l('Dalle fraîche et acier', 'Fresh slab and steel'), 'g_A', 'g_A', r.charges.gA, 'kN/m', undefined, 3),
    fige(l('Permanentes, section mixte', 'Dead load, composite'), 'g', 'g', r.charges.g, 'kN/m', undefined, 3),
    fige(l('Exploitation, section mixte', 'Imposed load, composite'), 'q', 'q', r.charges.q, 'kN/m', undefined, 3),
    fige(l('Combinaison ELU', 'ULS combination'), 'q_Ed', 'q_Ed', r.charges.qEd, 'kN/m', 'EN 1990, eq. 6.10', 3),
  ]);
  pousser(l('Résistances, ELU', 'Resistances, ULS'), [
    fige(l('Largeur efficace', 'Effective width'), 'b_eff', 'b_eff', r.beff, 'mm', 'EN 1994-1-1, 5.4.1.2', 0),
    fige(l('Moment plastique', 'Plastic moment'), 'M_pl,Rd', 'M_pl_Rd', r.plastique.MplRd, 'kN·m', 'EN 1994-1-1, 6.2.1.2', 1),
    fige(l('Résistance d’un goujon', 'Stud resistance'), 'P_Rd', 'P_Rd', r.goujon.PRd, 'kN', 'EN 1994-1-1, 6.6.3.1', 1),
    fige(l('Degré de connexion', 'Degree of connection'), 'η', 'eta', r.moment.eta, '-', 'EN 1994-1-1, 6.6.1.2', 3),
    fige(l('Moment résistant', 'Resistance moment'), 'M_Rd', 'M_Rd', r.moment.MRd, 'kN·m', 'EN 1994-1-1, 6.6.1.2', 1),
    fige(l('Moment de calcul', 'Design moment'), 'M_Ed', 'M_Ed', r.MEd, 'kN·m', 'EN 1990, eq. 6.10', 1),
    fige(l('Effort tranchant plastique', 'Plastic shear'), 'V_pl,Rd', 'V_pl_Rd', r.VplRd, 'kN', 'EN 1993-1-1, 6.2.6', 1),
    fige(l('Effort tranchant de calcul', 'Design shear'), 'V_Ed', 'V_Ed', r.VEd, 'kN', 'EN 1990, eq. 6.10', 1),
    fige(l('Cisaillement longitudinal', 'Longitudinal shear'), 'v_Ed', 'v_Ed', r.cisaillement.vEd, 'MPa', 'EN 1994-1-1, 6.6.2.1', 2),
    fige(l('Bielle de compression', 'Compression strut'), 'v_Rd,max', 'v_Rd_max', r.cisaillement.vRdMax, 'MPa', 'EN 1994-1-1, 6.6.2.1', 2),
  ]);
  if (r.construction !== null) {
    const k = r.construction;
    pousser(l('Phase de construction, acier seul', 'Construction stage, steel alone'), [
      fige(l('Moment de calcul', 'Design moment'), 'M_Ed', 'M_Ed_c', k.MEd, 'kN·m', 'EN 1990, eq. 6.10', 1),
      fige(l('Résistance au déversement', 'Lateral-torsional resistance'), 'M_b,Rd', 'M_b_Rd', k.MbRd, 'kN·m', 'EN 1993-1-1, 6.3.2', 1),
    ]);
  }
  pousser(l('Service, ELS', 'Service, SLS'), [
    fige(l('Flèche totale', 'Total deflection'), 'δ_tot', 'delta_tot', r.els.deltaTotal, 'mm', undefined, 2),
    fige(l('Rapport L/δ', 'Ratio L/δ'), 'L/δ', 'L_delta', r.els.rapport, '-', undefined, 0),
  ]);
  return groupes;
}

function verificationsDuClasseur(r: Resultat): VerificationXlsx[] {
  const v: VerificationXlsx[] = [
    {
      nom: l('Flexion ELU', 'Bending, ULS'), sollicitation: 'M_Ed', resistance: 'M_Rd', unite: 'kN·m', decimales: 1,
      valeurSollicitation: r.MEd, valeurResistance: r.moment.MRd, clause: 'EN 1994-1-1, 6.2.1.2',
    },
    {
      nom: l('Tranchant ELU', 'Shear, ULS'), sollicitation: 'V_Ed', resistance: 'V_pl,Rd', unite: 'kN', decimales: 1,
      valeurSollicitation: r.VEd, valeurResistance: r.VplRd, clause: 'EN 1993-1-1, 6.2.6',
    },
    {
      nom: l('Cisaillement longitudinal', 'Longitudinal shear'), sollicitation: 'v_Ed', resistance: 'v_Rd,max', unite: 'MPa', decimales: 2,
      valeurSollicitation: r.cisaillement.vEd, valeurResistance: r.cisaillement.vRdMax, clause: 'EN 1994-1-1, 6.6.2.1',
    },
  ];
  if (r.construction !== null) {
    v.push({
      nom: l('Déversement, construction', 'Lateral-torsional buckling, construction'), sollicitation: 'M_Ed', resistance: 'M_b,Rd', unite: 'kN·m', decimales: 1,
      valeurSollicitation: r.construction.MEd, valeurResistance: r.construction.MbRd, clause: 'EN 1993-1-1, 6.3.2',
    });
  }
  return v;
}

/** Classeur du calcul, dans la langue courante de la page. */
export function classeurDuCalcul(c: Calcul, r: Resultat, infos: { titre: string; projet: string; element: string; date: string }): ClasseurCalcul {
  const cartouche: CartoucheXlsx = {
    titre: infos.titre,
    projet: infos.projet,
    element: infos.element.trim() === '' ? l('Poutre mixte', 'Composite beam') : infos.element,
    outil: 'plancher-mixte',
    version: VERSION_OUTIL,
    norme: 'EN 1994-1-1, EN 1990, EN 1993-1-1',
    date: infos.date,
  };
  return { cartouche, donnees: donneesDuClasseur(c), calcul: calculDuClasseur(r), verifications: verificationsDuClasseur(r) };
}

/** Octets et nom du fichier. */
export function fichierExcel(c: ClasseurCalcul): { nom: string; octets: Uint8Array } {
  return {
    nom: nomDeFichierXlsx('plancher-mixte', c.cartouche.element, 'EN1994-1-1', c.cartouche.date),
    octets: classeurDeCalcul(c),
  };
}

