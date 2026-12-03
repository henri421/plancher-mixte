/**
 * La saisie, en chaines, et sa conversion en donnees du noyau. PUR. Aucun calcul ici : le noyau fait foi.
 */

import { lireNombre } from 'aedificium-ui';
import { familles } from 'sections-ec3';
import { verifierPlancher, type ChargesPlancher, type DonneesPoutreMixte, type ResultatPlancher } from '../../src/index';
import { textes } from './textes';

export interface Saisie {
  profil: string;
  nuance: string;
  /** Portee et entraxe (m). */
  portee: string;
  entraxe: string;
  typeDalle: 'pleine' | 'bac';
  /** Dalle pleine : h_c ; bac : h_c au-dessus des nervures, h_p hauteur des nervures, b_0 largeur moyenne, t tole, n_r goujons par nervure (mm). */
  hc: string;
  hp: string;
  b0: string;
  t: string;
  nr: string;
  /** Beton : f_ck (MPa). */
  fck: string;
  /** Goujons : diametre d, hauteur hsc, resistance f_u (mm, mm, MPa) et nombre par demi-portee. */
  d: string;
  hsc: string;
  fu: string;
  nDemiPortee: string;
  /** Charges surfaciques (kPa) : poids de la dalle, finitions, exploitation, construction, fluage. */
  gDalle: string;
  gFinitions: string;
  q: string;
  qConstruction: string;
  phi: string;
  etaye: boolean;
  maintenu: boolean;
  /** Distance entre maintiens (m) ; vide : la portee. */
  LLT: string;
}

export interface Calcul {
  saisie: Saisie;
  donnees: DonneesPoutreMixte;
  charges: ChargesPlancher;
}
export type Resultat = ResultatPlancher;
export type Lecture = { ok: true; calcul: Calcul } | { ok: false; message: string };

const FORMAT = 'plancher-mixte/1';
const NUANCES = ['S235', 'S275', 'S355', 'S420', 'S460'] as const;

/** Le cas de la maquette, nombres ecrits a la francaise. */
export function saisieParDefaut(): Saisie {
  return {
    profil: 'IPE 300',
    nuance: 'S355',
    portee: '8',
    entraxe: '3',
    typeDalle: 'pleine',
    hc: '120',
    hp: '58',
    b0: '150',
    t: '0,88',
    nr: '1',
    fck: '25',
    d: '19',
    hsc: '100',
    fu: '450',
    nDemiPortee: '20',
    gDalle: '3',
    gFinitions: '1,5',
    q: '3',
    qConstruction: '0,75',
    phi: '2',
    etaye: false,
    maintenu: false,
    LLT: '',
  };
}

class Refus extends Error {}

/** Nombre obligatoire : le message nomme le champ. */
function nb(brut: string, champ: string): number {
  const v = lireNombre(brut);
  if (v === null) throw new Refus(textes().refus.nombre(champ, brut));
  return v;
}

/** Champ facultatif : vide -> undefined. */
function facultatif(brut: string, champ: string): number | undefined {
  return brut.trim() === '' ? undefined : nb(brut, champ);
}

/** Profils en I laminés du catalogue sections-ec3. */
export function profilsEnI(): string[] {
  return familles().filter((f) => f.type === 'I-lamine').flatMap((f) => f.noms);
}

export function lireSaisie(s: Saisie): Lecture {
  try {
    const c = textes().refus.champs;
    if (!profilsEnI().includes(s.profil)) throw new Refus(textes().refus.profil(s.profil));
    if (!(NUANCES as readonly string[]).includes(s.nuance)) throw new Refus(textes().refus.nuance(s.nuance));
    const dalle: DonneesPoutreMixte['dalle'] = s.typeDalle === 'bac'
      ? { type: 'bac', hp: nb(s.hp, c.hp), hc: nb(s.hc, c.hc), b0: nb(s.b0, c.b0), t: nb(s.t, c.t), nr: nb(s.nr, c.nr) }
      : { type: 'pleine', hc: nb(s.hc, c.hc) };
    const donnees: DonneesPoutreMixte = {
      profil: s.profil,
      nuance: s.nuance as DonneesPoutreMixte['nuance'],
      portee: nb(s.portee, c.portee),
      entraxe: nb(s.entraxe, c.entraxe),
      dalle,
      fck: nb(s.fck, c.fck),
      goujons: { d: nb(s.d, c.d), hsc: nb(s.hsc, c.hsc), fu: nb(s.fu, c.fu), nDemiPortee: nb(s.nDemiPortee, c.nDemiPortee) },
    };
    const charges: ChargesPlancher = {
      gDalle: nb(s.gDalle, c.gDalle),
      gFinitions: nb(s.gFinitions, c.gFinitions),
      q: nb(s.q, c.q),
      qConstruction: nb(s.qConstruction, c.qConstruction),
      phi: nb(s.phi, c.phi),
      etaye: s.etaye,
      maintenu: s.maintenu,
      LLT: facultatif(s.LLT, c.LLT),
    };
    return { ok: true, calcul: { saisie: s, donnees, charges } };
  } catch (err) {
    if (err instanceof Refus) return { ok: false, message: err.message };
    throw err;
  }
}

/** Verification du noyau ; leve si le noyau refuse (message du noyau). */
export function verifier(calcul: Calcul): Resultat {
  return verifierPlancher(calcul.donnees, calcul.charges);
}

export function serialiser(s: Saisie): string {
  return JSON.stringify({ format: FORMAT, ...s }, null, 2);
}

/** Relit un fichier de saisie ; un fichier d'un autre outil (autre format) est refuse. */
export function relire(contenu: string): Saisie {
  const brut = JSON.parse(contenu) as Record<string, unknown>;
  if (brut.format !== FORMAT) throw new Error(textes().refus.format(String(brut.format), FORMAT));
  const d = saisieParDefaut();
  const r: Record<string, unknown> = { ...d };
  for (const [k, v] of Object.entries(d)) {
    if (typeof v === 'string') r[k] = typeof brut[k] === 'string' ? brut[k] : v;
    else if (typeof v === 'boolean') r[k] = typeof brut[k] === 'boolean' ? brut[k] : v;
  }
  r.typeDalle = brut.typeDalle === 'bac' ? 'bac' : 'pleine';
  return r as unknown as Saisie;
}
