/**
 * Cablage de l'interface de la poutre mixte.
 *
 * Ce module ne calcule RIEN : il tient la saisie, appelle le noyau par `form`,
 * et confie la mise en forme aux modules purs.
 */

import {
  blocsEnTexte,
  brancherAides,
  brancherColonnes,
  definirLangue,
  langueCourante,
  langueDuDocument,
  notationHtml,
  ouvrirOuTelecharger,
  resultatsEnCsv,
  svgAutonome,
  telecharger,
  telechargerNotePdf,
} from 'aedificium-ui';
import { lireSaisie, profilsEnI, relire, saisieParDefaut, serialiser, verifier, type Calcul, type Resultat, type Saisie } from './form';
import { coupeMixte } from './dessin';
import { classeurDuCalcul, fichierExcel, TYPE_XLSX } from './excel';
import { STYLES_TRACE } from './export';
import { aide } from './aides';
import { noteDuCalcul, noteDuCalculObjet } from './note';
import { textes } from './textes';
import { entreesParSection, messageDErreur, verdictsHtml } from './vue';
import './style.css';

definirLangue(langueDuDocument(document));

// Les traits de la coupe sont les memes a l'ecran, dans le SVG exporte et dans la note.
const styleTrace = document.createElement('style');
styleTrace.textContent = STYLES_TRACE;
document.head.append(styleTrace);

const CLE_SAISIE = 'plancher-mixte/saisie';
const CLE_CARTOUCHE = 'plancher-mixte:cartouche';

function exige<T extends Element>(selecteur: string): T {
  const e = document.querySelector<T>(selecteur);
  if (e === null) throw new Error(textes().page.elementAbsent(selecteur));
  return e;
}

const formulaire = exige<HTMLFormElement>('#formulaire');
// Infobulles d'aide des champs (aedificium-ui) : survol du libelle, focus au clavier, toucher.
brancherAides(formulaire, aide);

const zones = {
  erreur: exige<HTMLElement>('[data-role="erreur"]'),
  coupe: exige<HTMLElement>('[data-role="coupe"]'),
  verdicts: exige<HTMLElement>('[data-role="verdicts"]'),
  volets: exige<HTMLElement>('[data-role="volets"]'),
};
const champProjet = exige<HTMLInputElement>('[data-role="projet"]');
const champElement = exige<HTMLInputElement>('[data-role="element"]');

type Racine = Record<string, unknown>;

/** Liste des profils en I du catalogue, pour l'aide à la saisie (champ à liste). */
exige<HTMLDataListElement>('#profils').innerHTML = profilsEnI().map((p) => `<option value="${p}"></option>`).join('');

function charger(): Saisie | null {
  try {
    const t = window.localStorage.getItem(CLE_SAISIE);
    return t === null ? null : relire(t);
  } catch {
    return null;
  }
}

function memoriser(): void {
  try {
    window.localStorage.setItem(CLE_SAISIE, serialiser(saisie));
  } catch {
    // Stockage indisponible : la page fonctionne sans.
  }
}

function lireCartouche(): { projet: string; element: string } {
  try {
    const t = window.localStorage.getItem(CLE_CARTOUCHE);
    if (t === null) return { projet: '', element: '' };
    const c = JSON.parse(t) as { projet?: unknown; element?: unknown };
    return { projet: typeof c.projet === 'string' ? c.projet : '', element: typeof c.element === 'string' ? c.element : '' };
  } catch {
    return { projet: '', element: '' };
  }
}

let saisie: Saisie = charger() ?? saisieParDefaut();
let dernier: { calcul: Calcul; resultat: Resultat } | null = null;

function ecrireSaisie(): void {
  for (const e of formulaire.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-champ]')) {
    const cle = e.dataset.champ;
    if (cle === undefined) continue;
    const v = (saisie as unknown as Racine)[cle];
    if (e instanceof HTMLInputElement && e.type === 'checkbox') e.checked = v === true;
    else e.value = String(v);
  }
  ajusterAffichage();
}

function montrerErreur(message: string | null): void {
  zones.erreur.hidden = message === null;
  zones.erreur.innerHTML = message === null ? '' : notationHtml(message);
}

/** Affiche ou masque les champs selon le type de dalle. */
function ajusterAffichage(): void {
  for (const z of formulaire.querySelectorAll<HTMLElement>('[data-si-bac]')) z.hidden = saisie.typeDalle !== 'bac';
  for (const z of formulaire.querySelectorAll<HTMLElement>('[data-si-pleine]')) z.hidden = saisie.typeDalle !== 'pleine';
  for (const z of formulaire.querySelectorAll<HTMLElement>('[data-si-llt]')) z.hidden = saisie.etaye;
}

function viderResultats(): void {
  dernier = null;
  zones.coupe.innerHTML = '';
  zones.verdicts.innerHTML = '';
  zones.volets.innerHTML = '';
}

/** Recalcul : le noyau répond en quelques millisecondes. */
function recalculer(): void {
  memoriser();
  ajusterAffichage();
  const lecture = lireSaisie(saisie);
  if (!lecture.ok) {
    montrerErreur(lecture.message);
    return viderResultats();
  }
  let resultat: Resultat;
  try {
    resultat = verifier(lecture.calcul);
  } catch (e) {
    montrerErreur(messageDErreur(e));
    return viderResultats();
  }
  montrerErreur(null);
  dernier = { calcul: lecture.calcul, resultat };
  zones.coupe.innerHTML = coupeMixte(lecture.calcul, resultat);
  zones.verdicts.innerHTML = verdictsHtml(lecture.calcul, resultat);
  zones.volets.innerHTML = voletsHtml(lecture.calcul, resultat);
}

/** Recalcul différé : la frappe reste fluide. */
let minuterie: ReturnType<typeof setTimeout> | null = null;
function recalculerBientot(): void {
  if (minuterie !== null) clearTimeout(minuterie);
  minuterie = setTimeout(() => { minuterie = null; recalculer(); }, 250);
}

function lireEdition(cible: EventTarget | null): void {
  if (!(cible instanceof HTMLInputElement || cible instanceof HTMLSelectElement)) return;
  const cle = cible.dataset.champ;
  if (cle === undefined) return;
  const v = cible instanceof HTMLInputElement && cible.type === 'checkbox' ? cible.checked : cible.value;
  (saisie as unknown as Racine)[cle] = v;
  recalculerBientot();
}

formulaire.addEventListener('input', (e) => lireEdition(e.target));
formulaire.addEventListener('change', (e) => lireEdition(e.target));

function cartouche(): { projet: string; element: string; date: string } {
  return { projet: champProjet.value, element: champElement.value, date: new Date().toISOString().slice(0, 10) };
}

document.addEventListener('click', (evenement) => {
  const cible = evenement.target;
  if (!(cible instanceof HTMLElement)) return;
  const bouton = cible.closest('button');
  if (bouton === null) return;
  const action = bouton.dataset.action;
  if (action === undefined) return;

  if (action === 'enregistrer') return telecharger('plancher-mixte.json', serialiser(saisie), 'application/json;charset=utf-8');
  if (action === 'reinitialiser') { saisie = saisieParDefaut(); ecrireSaisie(); return recalculer(); }

  if (!action.startsWith('exporter-')) return;
  if (dernier === null) return montrerErreur(textes().messages.rienAExporter);
  const e = dernier;
  if (action === 'exporter-note' || action === 'exporter-note-pdf') {
    const html = noteDuCalcul(e.calcul, e.resultat, cartouche());
    if (action === 'exporter-note-pdf') {
      void telechargerNotePdf('plancher-mixte-note.pdf', noteDuCalculObjet(e.calcul, e.resultat, cartouche()), STYLES_TRACE).catch(() => ouvrirOuTelecharger('plancher-mixte-note.html', html));
    } else {
      ouvrirOuTelecharger('plancher-mixte-note.html', html);
    }
  } else if (action === 'exporter-coupe') {
    telecharger('plancher-mixte-coupe.svg', svgAutonome(coupeMixte(e.calcul, e.resultat), STYLES_TRACE), 'image/svg+xml;charset=utf-8');
  } else if (action === 'exporter-excel') {
    const classeur = classeurDuCalcul(e.calcul, e.resultat, { ...cartouche(), titre: document.querySelector('header h1')?.textContent ?? 'Poutre mixte' });
    const f = fichierExcel(classeur);
    telecharger(f.nom, f.octets, TYPE_XLSX);
  } else if (action === 'exporter-resultats') {
    const en = entreesParSection(e.calcul);
    const blocs = [
      { titre: textes().note.titreEntrees, lignes: [...en.geometrie, ...en.materiaux, ...en.charges], note: null },
    ];
    telecharger('plancher-mixte-resultats.csv', resultatsEnCsv(blocsEnTexte(blocs)), 'text/csv;charset=utf-8');
  }
});

exige<HTMLInputElement>('[data-role="ouvrir"]').addEventListener('change', async (e) => {
  const entree = e.target as HTMLInputElement;
  const f = entree.files?.[0];
  entree.value = '';
  if (f === undefined) return;
  try {
    saisie = relire(await f.text());
  } catch (err) {
    return montrerErreur(messageDErreur(err));
  }
  ecrireSaisie();
  recalculer();
});

const cartoucheMemorise = lireCartouche();
champProjet.value = cartoucheMemorise.projet;
champElement.value = cartoucheMemorise.element;
for (const champ of [champProjet, champElement]) {
  champ.addEventListener('input', () => {
    try {
      window.localStorage.setItem(CLE_CARTOUCHE, JSON.stringify({ projet: champProjet.value, element: champElement.value }));
    } catch {
      // Stockage indisponible.
    }
  });
}

/*
 * COLONNES REDIMENSIONNABLES (aedificium-ui v1.24.0) : saisie et resultat se partagent la largeur.
 * Au-dessous de la largeur de bascule, la feuille de style les empile et rien n'est applique.
 */
const grille = document.querySelector('main');
if (grille instanceof HTMLElement) {
  brancherColonnes(grille, {
    cle: 'plancher-mixte',
    minimums: [288, 320],
    actifSi: '(min-width: 62rem)',
    libelle:
      langueCourante() === 'en'
        ? 'Drag to resize the columns; double-click: default widths'
        : 'Tirer pour redimensionner les colonnes ; double-clic : largeurs par défaut',
  });
}

ecrireSaisie();
recalculer();

// Hors navigateur (tests), pas de service worker.
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void import('./pwa').then((m) => m.enregistrerServiceWorker());
}

/** Volets sous le verdict : hypothèses de la note. */
function voletsHtml(_c: Calcul, _r: Resultat): string {
  const t = textes();
  return `<details class="deriv"><summary>${t.vue.hypotheses}</summary><div><ul>${t.note.hypotheses.map((h) => `<li>${notationHtml(h)}</li>`).join('')}</ul></div></details>`;
}
