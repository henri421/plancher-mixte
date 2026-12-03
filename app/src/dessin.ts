/**
 * Coupe de la poutre mixte, en SVG. PUR : uniquement des coordonnees et des couleurs, aucun calcul.
 * Trois zones cote a cote, a la meme echelle verticale : la coupe, le diagramme plastique (ELU) et le diagramme
 * elastique (ELS, n_0). La dalle est tronquee (traits de coupure) quand b_eff ne tient pas a l'echelle du profil.
 * Les cotes sont lues dans le resultat du noyau (b_eff, axe neutre plastique, centre de gravite ELS).
 */

import { notationSvg, nombreAffiche } from 'aedificium-ui';
import { profilCatalogue } from 'sections-ec3';
import { inertieHomogeneisee } from '../../src/index';
import type { Calcul, Resultat } from './form';
import { textes } from './textes';

const LARGEUR = 645;
const HAUTEUR = 310;
const Y0 = 56;          // haut de la dalle
const HAUT_UTILE = 200; // hauteur dessinee de la section complete
const X0 = 200;         // axe de la coupe
const DEMI_DALLE = 125; // demi-largeur maximale de la dalle dessinee
const XP = 425;         // axe du diagramme plastique
const XE = 545;         // axe du diagramme elastique
const DEMI_DIAG = 30;

/** Nombre fini, ou 0 : jamais de NaN dans un attribut SVG. */
const a = (v: number): string => (Number.isFinite(v) ? String(Number(v.toFixed(2))) : '0');
const nb = (v: number, d: number): string => (Number.isFinite(v) ? nombreAffiche(v, d) : '—');
const poly = (pts: Array<[number, number]>): string => pts.map(([x, y]) => `${a(x)},${a(y)}`).join(' ');

/** Trait de coupure vertical (zigzag) a l'abscisse x, entre y1 et y2. */
function coupure(x: number, y1: number, y2: number): string {
  const m = (y1 + y2) / 2;
  return `<polyline class="coupure" points="${poly([[x, y1 - 5], [x, m - 4], [x - 4, m - 1], [x + 4, m + 1], [x, m + 4], [x, y2 + 5]])}" />`;
}

/** Coupe de la poutre : dalle, profil en I, axe neutre plastique, diagrammes de contraintes, cotes. */
export function coupeMixte(c: Calcul, r: Resultat): string {
  const t = textes().dessin;
  const d = c.donnees;
  const profil = profilCatalogue(d.profil);
  const bEff = r.beff;
  const hc = d.dalle.hc;
  const hp = d.dalle.type === 'bac' ? d.dalle.hp : 0;
  const h = profil.h;
  const sc = HAUT_UTILE / (hc + hp + h);
  const demiDalle = Math.min((bEff * sc) / 2, DEMI_DALLE);
  const tronquee = (bEff * sc) / 2 > DEMI_DALLE;
  const xG = X0 - demiDalle;
  const xD = X0 + demiDalle;
  const yDalle = Y0 + hc * sc;
  const yProfil = Y0 + (hc + hp) * sc;
  const yBas = yProfil + h * sc;
  const bP = profil.b * sc;
  const xProfil = X0 - bP / 2;
  const xPl = Math.min(Math.max(r.plastique.x, 0), hc + hp + h);
  const yAxe = Y0 + xPl * sc;
  const yGElas = inertieHomogeneisee(d, r.els.n0).yG;
  const yElas = Y0 + yGElas * sc;

  // --- Coupe
  const b0 = d.dalle.type === 'bac' ? d.dalle.b0 : 0;
  const dalleSvg = `<rect data-role="dalle" class="dalle" x="${a(xG)}" y="${a(Y0)}" width="${a(2 * demiDalle)}" height="${a(hc * sc)}" />` +
    (hp > 0 ? `<rect class="nervure" x="${a(X0 - (b0 * sc) / 2)}" y="${a(yDalle)}" width="${a(b0 * sc)}" height="${a(hp * sc)}" />` : '') +
    (tronquee ? coupure(xG, Y0, yDalle) + coupure(xD, Y0, yDalle) : '');
  const profilSvg = `<g data-role="profil" class="profil">` +
    `<rect x="${a(xProfil)}" y="${a(yProfil)}" width="${a(bP)}" height="${a(profil.tf * sc)}" />` +
    `<rect x="${a(X0 - (profil.tw * sc) / 2)}" y="${a(yProfil + profil.tf * sc)}" width="${a(Math.max(profil.tw * sc, 1))}" height="${a((h - 2 * profil.tf) * sc)}" />` +
    `<rect x="${a(xProfil)}" y="${a(yBas - profil.tf * sc)}" width="${a(bP)}" height="${a(profil.tf * sc)}" />` +
    `</g>`;
  const goujon = `<line class="goujon" x1="${a(X0)}" y1="${a(yProfil)}" x2="${a(X0)}" y2="${a(yProfil - Math.min(d.goujons.hsc, hc + hp) * sc)}" />`;

  const cotes = `<g class="cotes">` +
    `<line class="cote" x1="${a(xG)}" y1="${a(Y0 - 14)}" x2="${a(xD)}" y2="${a(Y0 - 14)}" />` +
    `<line class="cote" x1="${a(xG)}" y1="${a(Y0 - 18)}" x2="${a(xG)}" y2="${a(Y0 - 10)}" />` +
    `<line class="cote" x1="${a(xD)}" y1="${a(Y0 - 18)}" x2="${a(xD)}" y2="${a(Y0 - 10)}" />` +
    `<text class="cote" x="${a(X0)}" y="${a(Y0 - 20)}" text-anchor="middle">${notationSvg(`${t.beff} = ${nb(bEff, 0)} mm`)}</text>` +
    `<line class="cote" x1="${a(xG - 10)}" y1="${a(Y0)}" x2="${a(xG - 10)}" y2="${a(yDalle)}" />` +
    `<text class="cote" x="${a(xG - 14)}" text-anchor="end" y="${a((Y0 + yDalle) / 2 + 4)}">${notationSvg(`${t.hc} = ${nb(hc, 0)}`)}</text>` +
    `<line class="cote" x1="${a(xProfil - 12)}" y1="${a(yProfil)}" x2="${a(xProfil - 12)}" y2="${a(yBas)}" />` +
    `<text class="cote" x="${a(xProfil - 16)}" y="${a((yProfil + yBas) / 2 + 4)}" text-anchor="end">${notationSvg(`${t.h} = ${nb(h, 0)}`)}</text>` +
    `<text class="etiquette" x="${a(X0)}" y="${a(yBas + 18)}" text-anchor="middle">${d.profil} ${d.nuance}</text>` +
    `</g>`;

  // --- Diagramme plastique : compression a gauche, traction a droite
  const comp: string[] = [];
  const trac: string[] = [];
  const rect = (x: number, y1: number, y2: number, w: number): string =>
    y2 > y1 ? `<rect x="${a(x)}" y="${a(y1)}" width="${a(w)}" height="${a(y2 - y1)}" />` : '';
  comp.push(rect(XP - DEMI_DIAG * 0.7, Y0, Math.min(yAxe, yDalle), DEMI_DIAG * 0.7));
  comp.push(rect(XP - DEMI_DIAG, yProfil, Math.max(yProfil, Math.min(yAxe, yBas)), DEMI_DIAG));
  trac.push(rect(XP, Math.max(yProfil, yAxe), yBas, DEMI_DIAG));
  const plastiqueSvg = `<g data-role="contraintes-plastiques">` +
    `<line class="repere" x1="${a(XP)}" y1="${a(Y0)}" x2="${a(XP)}" y2="${a(yBas)}" />` +
    `<g class="comp">${comp.join('')}</g><g class="trac">${trac.join('')}</g>` +
    `<text class="etiquette" x="${a(XP - DEMI_DIAG * 0.7 - 4)}" y="${a(Y0 - 4)}" text-anchor="middle">${notationSvg(t.fcd)}</text>` +
    `<text class="etiquette" x="${a(XP + DEMI_DIAG + 4)}" y="${a(yBas - 4)}">${notationSvg(t.fyd)}</text>` +
    `<text class="titre-diag" x="${a(XP)}" y="${a(HAUTEUR - 8)}" text-anchor="middle">${t.plastique}</text>` +
    `</g>`;
  const axeSvg = `<line data-role="axe-plastique" class="axe" x1="${a(xG - 6)}" y1="${a(yAxe)}" x2="${a(XP + DEMI_DIAG + 4)}" y2="${a(yAxe)}" />` +
    `<text class="etiquette axe-texte" x="${a(XP + DEMI_DIAG + 6)}" y="${a(yAxe + 4)}">x = ${nb(xPl, 0)}</text>`;

  // --- Diagramme elastique (ELS) : sigma proportionnelle a (y - y_G), divisee par n_0 dans le beton
  const n0 = r.els.n0 > 0 ? r.els.n0 : 1;
  const k = DEMI_DIAG / Math.max(Math.abs(yElas - Y0) / n0, Math.abs(yProfil - yElas), Math.abs(yBas - yElas), 1);
  const largeur = (y: number, n: number): number => (k * (y - yElas)) / n;
  const elastiqueSvg = `<g data-role="contraintes-elastiques">` +
    `<line class="repere" x1="${a(XE)}" y1="${a(Y0)}" x2="${a(XE)}" y2="${a(yBas)}" />` +
    `<polygon class="elas-beton" points="${poly([[XE, Y0], [XE + largeur(Y0, n0), Y0], [XE + largeur(yDalle, n0), yDalle], [XE, yDalle]])}" />` +
    `<polygon class="elas-acier" points="${poly([[XE, yProfil], [XE + largeur(yProfil, 1), yProfil], [XE + largeur(yBas, 1), yBas], [XE, yBas]])}" />` +
    `<line class="ligne-g" x1="${a(X0 + bP / 2 + 4)}" y1="${a(yElas)}" x2="${a(XE + DEMI_DIAG + 4)}" y2="${a(yElas)}" />` +
    `<text class="etiquette" x="${a(XE + DEMI_DIAG + 6)}" y="${a(yElas + 4)}">${notationSvg(`y_G = ${nb(yGElas, 0)}`)}</text>` +
    `<text class="titre-diag" x="${a(XE)}" y="${a(HAUTEUR - 22)}" text-anchor="middle">${t.elastique}</text>` +
    `<text class="titre-diag" x="${a(XE)}" y="${a(HAUTEUR - 8)}" text-anchor="middle">${notationSvg(`${t.n0} = ${nb(r.els.n0, 1)}`)}</text>` +
    `</g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARGEUR} ${HAUTEUR}" role="img" aria-label="${t.aria}">` +
    `<g class="coupe">${dalleSvg}${profilSvg}${goujon}</g>` +
    plastiqueSvg + elastiqueSvg + axeSvg + cotes +
    `</svg>`;
}
