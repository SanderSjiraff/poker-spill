import type { Kort } from './kort'
import { lagPotter, type Pott } from './potter'
import { lovligeValg } from './regler'
import { aktiv, erAllIn, type Blinds, type Fase, type Hand, type Hendelse, type LovligeValg, type Resultat } from './tilstand'

// Det én spiller får se (PRODUCT.md §4). Botene og Claude får bare dette, aldri Hand:
// ingen andres hullkort (før de vises ved showdown) og ingen kortstokk.

export type SpillerSyn = {
  sete: number
  navn: string
  stack: number
  satsetRunde: number
  satsetHand: number
  iHand: boolean
  foldet: boolean
  allIn: boolean
  kort: Kort[] | null // egne kort, eller kort som er vist ved showdown
}

export type Syn = {
  sete: number // hvem synet er for
  nr: number
  blinds: Blinds
  knapp: number
  fase: Fase
  board: Kort[]
  mineKort: Kort[]
  spillere: SpillerSyn[]
  potter: Pott[]
  totalPott: number
  hoyeste: number
  minsteRaise: number
  tur: number | null
  lovlige: LovligeValg | null // bare når det er denne spillerens tur
  logg: Hendelse[] // inneholder ingen skjulte kort
  resultat: Resultat | null
}

export function synFor(hand: Hand, sete: number): Syn {
  if (!hand.seter[sete]) throw new Error(`Ukjent sete: ${sete}`)
  const vist = new Map<number, Kort[]>()
  for (const h of hand.logg) if (h.type === 'vis') vist.set(h.sete, [...h.kort])

  const spillere = hand.seter.map((s, i) => ({
    sete: i,
    navn: s.navn,
    stack: s.stack,
    satsetRunde: s.satsetRunde,
    satsetHand: s.satsetHand,
    iHand: s.iHand,
    foldet: s.foldet,
    allIn: erAllIn(s) && hand.fase !== 'ferdig', // etter hånden er stacken det som gjelder
    kort: i === sete ? [...s.kort] : (vist.get(i) ?? null),
  }))
  const potter = lagPotter(
    hand.seter.map((s) => s.satsetHand),
    hand.seter.map(aktiv),
    hand.seter.map(erAllIn),
  )

  return structuredClone({
    sete,
    nr: hand.nr,
    blinds: hand.blinds,
    knapp: hand.knapp,
    fase: hand.fase,
    board: hand.board,
    mineKort: hand.seter[sete].kort,
    spillere,
    potter,
    totalPott: hand.seter.reduce((sum, s) => sum + s.satsetHand, 0),
    hoyeste: hand.hoyeste,
    minsteRaise: hand.minsteRaise,
    tur: hand.tur,
    lovlige: hand.tur === sete ? lovligeValg(hand) : null,
    logg: hand.logg,
    resultat: hand.resultat,
  })
}
