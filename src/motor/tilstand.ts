import type { Handverdi } from './handverdi'
import type { Kort } from './kort'
import type { Pott } from './potter'

// Datamodellen for én hånd (PRODUCT.md §4). Alle beløp i hele chips.
// Bordet endres bare gjennom utfor() i regler.ts, som gir en ny Hand og lar den gamle være.

export type Fase = 'preflop' | 'flop' | 'turn' | 'river' | 'ferdig'

// Pokerhandlingene heter som på skjermen (PRODUCT.md §2).
// bet/raise: «til» er det spilleren har satset i runden etter handlingen («raise to 60»).
// All-in er bet/raise til alt spilleren har, eller et call som bruker hele stacken.
export type Handling =
  | { type: 'fold' }
  | { type: 'check' }
  | { type: 'call' }
  | { type: 'bet'; til: number }
  | { type: 'raise'; til: number }

export type Sete = {
  navn: string
  start: number // stack da hånden startet
  stack: number // chips foran spilleren, ikke satset ennå
  kort: Kort[] // hullkort, tom hvis ikke med
  iHand: boolean // hadde chips da hånden startet
  foldet: boolean
  satsetRunde: number // satset i denne innsatsrunden
  satsetHand: number // satset totalt i hånden (grunnlaget for pottene)
  svartePaa: number // raise-telleren da spilleren sist handlet i runden; −1 = ikke handlet ennå
}

export type Hendelse =
  | { type: 'blind'; sete: number; belop: number; allIn: boolean }
  | { type: 'handling'; sete: number; handling: Handling['type']; belop: number; til: number; allIn: boolean }
  | { type: 'kort'; fase: 'flop' | 'turn' | 'river'; kort: Kort[] }
  | { type: 'retur'; sete: number; belop: number } // bet ingen callet, tilbake til den som satset
  | { type: 'vis'; sete: number; kort: Kort[]; verdi: Handverdi }
  | { type: 'pott'; belop: number; deltakere: number[]; vinnere: number[]; andeler: number[]; verdi: Handverdi | null }

export type PottResultat = Pott & { vinnere: number[]; andeler: number[]; verdi: Handverdi | null }
export type Resultat = {
  showdown: boolean
  potter: PottResultat[]
  netto: number[] // per sete: stack nå minus stack ved start
}

export type Blinds = { small: number; big: number }

export type Hand = {
  nr: number
  fro: number
  blinds: Blinds
  knapp: number
  seter: Sete[]
  kortstokk: Kort[] // det som er igjen; aldri synlig for spillerne
  brent: Kort[] // brente kort før flop, turn og river; aldri synlige
  board: Kort[]
  fase: Fase
  tur: number | null // setet som skal handle, null når hånden er ferdig
  hoyeste: number // høyeste satsetRunde i runden (det som må calles)
  minsteRaise: number // minste økning for en full raise
  teller: number // øker ved hver full bet/raise i runden; brukes til å se om runden er åpnet igjen
  logg: Hendelse[]
  resultat: Resultat | null
}

export type Spenn = { min: number; max: number }
export type LovligeValg = {
  fold: true
  check: boolean
  call: number | null // chips som må legges i for å calle (mindre enn hele beløpet hvis det blir all-in)
  bet: Spenn | null // lovlige «til»-beløp
  raise: Spenn | null
}

export const aktiv = (s: Sete): boolean => s.iHand && !s.foldet // kan fortsatt vinne
export const kanHandle = (s: Sete): boolean => aktiv(s) && s.stack > 0 // ikke all-in
export const erAllIn = (s: Sete): boolean => aktiv(s) && s.stack === 0
