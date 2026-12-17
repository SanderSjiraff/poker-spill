import { nesteKnapp, nyHand, utfor } from './regler'
import { heltall, medFro } from './tilfeldig'
import type { Blinds, Hand, Handling } from './tilstand'

// En økt (PRODUCT.md §5): mange hender etter hverandre, som cash game eller turnering.
// Rene funksjoner som gir en ny Okt; den gamle endres ikke. Sete 0 er alltid deg.

export type Spillform = 'cash' | 'turnering'
export type BotType = 'lett' | 'middels' | 'klippen' | 'haien' | 'synestasjonen' | 'galningen'
// Hva du velger i oppsettet: alle like, eller en blanding av personligheter (PRODUCT.md §6).
export type Niva = 'lett' | 'middels' | 'blandet'
export const PERSONLIGHETER = ['klippen', 'haien', 'synestasjonen', 'galningen', 'middels'] as const satisfies BotType[]

export type Deltaker = {
  navn: string
  bot: BotType | null // null = menneske
  stack: number // stack mellom hendene (under en hånd står den gjeldende i hand.seter)
  innkjop: number // cash: alt kjøpt inn for til nå
  ute: boolean // turnering: gått tom
  plass: number | null // turnering: sluttplassering
}

export type Okt = {
  form: Spillform
  niva: Niva
  fro: number
  deltakere: Deltaker[]
  knapp: number
  handNr: number // antall hender startet
  hand: Hand | null
  ferdig: boolean
}

export const CASH = { blinds: { small: 1, big: 2 }, start: 200 } as const
export const TURNERING = { start: 1500, henderPerNiva: 10 } as const
export const NIVAER: Blinds[] = [
  [10, 20], [15, 30], [25, 50], [50, 100], [75, 150], [100, 200], [150, 300],
  [200, 400], [300, 600], [500, 1000], [750, 1500], [1000, 2000], [1500, 3000], [2000, 4000],
].map(([small, big]) => ({ small, big }))
export const BOTNAVN = ['Ada', 'Bjørn', 'Cleo', 'Dag', 'Eli'] as const
export const MAKS_BOTER = 5

export type NyOkt = { form: Spillform; navn: string; antallBoter: number; fro: number; niva?: Niva }

export function nyOkt(opp: NyOkt): Okt {
  if (!Number.isInteger(opp.antallBoter) || opp.antallBoter < 1 || opp.antallBoter > MAKS_BOTER)
    throw new Error(`1–${MAKS_BOTER} motstandere`)
  const start = opp.form === 'cash' ? CASH.start : TURNERING.start
  const deltaker = (navn: string, bot: BotType | null): Deltaker => ({
    navn,
    bot,
    stack: start,
    innkjop: start,
    ute: false,
    plass: null,
  })
  const deltakere = [
    deltaker(opp.navn.trim() || 'Du', null),
    ...botTyper(opp.niva ?? 'lett', opp.antallBoter, opp.fro).map((b, i) => deltaker(BOTNAVN[i], b)),
  ]
  return {
    form: opp.form,
    niva: opp.niva ?? 'lett',
    fro: opp.fro >>> 0,
    deltakere,
    knapp: heltall(medFro(opp.fro), deltakere.length),
    handNr: 0,
    hand: null,
    ferdig: false,
  }
}

// Blandet: personlighetene i tilfeldig rekkefølge (med øktens frø), ingen to like.
function botTyper(niva: Niva, antall: number, fro: number): BotType[] {
  if (niva !== 'blandet') return Array.from({ length: antall }, () => niva)
  const t = medFro(fro ^ 0x51ed27)
  const liste: BotType[] = [...PERSONLIGHETER]
  for (let i = liste.length - 1; i > 0; i--) {
    const j = heltall(t, i + 1)
    ;[liste[i], liste[j]] = [liste[j], liste[i]]
  }
  return liste.slice(0, antall)
}

// Turnering: nivå etter hvor mange hender som er spilt, ikke tid (PRODUCT.md §5).
export function niva(okt: Okt, handNr = okt.handNr): number {
  if (okt.form === 'cash') return 0
  return Math.min(Math.floor(Math.max(handNr - 1, 0) / TURNERING.henderPerNiva), NIVAER.length - 1)
}
export const blindsFor = (okt: Okt, handNr = okt.handNr): Blinds =>
  okt.form === 'cash' ? { ...CASH.blinds } : NIVAER[niva(okt, handNr)]

// Hender igjen på dette nivået, medregnet den som spilles nå. null for cash og siste nivå.
export function henderIgjenPaNiva(okt: Okt): number | null {
  if (okt.form === 'cash' || niva(okt) === NIVAER.length - 1) return null
  return TURNERING.henderPerNiva - (Math.max(okt.handNr - 1, 0) % TURNERING.henderPerNiva)
}

const handPagar = (okt: Okt) => okt.hand !== null && okt.hand.fase !== 'ferdig'
const medChips = (okt: Okt) => okt.deltakere.filter((d) => !d.ute && d.stack > 0).length

export function kanStarteHand(okt: Okt): boolean {
  return !okt.ferdig && !handPagar(okt) && medChips(okt) >= 2
}

// Frø per hånd, avledet av øktens frø, så hele økten kan spilles om igjen.
export const handFro = (fro: number, nr: number) => (Math.imul(nr, 0x9e3779b1) ^ fro) >>> 0

export function startHand(okt: Okt): Okt {
  if (!kanStarteHand(okt)) throw new Error('Kan ikke starte en ny hånd nå')
  const stacks = okt.deltakere.map((d) => (d.ute ? 0 : d.stack))
  const knapp = okt.handNr === 0 && stacks[okt.knapp] > 0 ? okt.knapp : nesteKnapp(stacks, okt.knapp)
  const nr = okt.handNr + 1
  const hand = nyHand({
    spillere: okt.deltakere.map((d, i) => ({ navn: d.navn, stack: stacks[i] })),
    knapp,
    blinds: blindsFor(okt, nr),
    fro: handFro(okt.fro, nr),
    nr,
  })
  return medHand({ ...okt, knapp, handNr: nr }, hand)
}

export function handle(okt: Okt, sete: number, handling: Handling): Okt {
  if (!okt.hand || !handPagar(okt)) throw new Error('Ingen hånd pågår')
  return medHand(okt, utfor(okt.hand, sete, handling))
}

// Når hånden er ferdig: oppdater stacker, hvem som er ute og plasseringer.
function medHand(okt: Okt, hand: Hand): Okt {
  if (hand.fase !== 'ferdig') return { ...okt, hand }
  const deltakere = okt.deltakere.map((d, i) => ({ ...d, stack: hand.seter[i].stack }))
  let ferdig = false

  if (okt.form === 'turnering') {
    const igjenFor = deltakere.filter((d) => !d.ute).length
    // Går flere ut i samme hånd, får den som startet hånden med mest, best plass.
    const nyeUte = deltakere
      .map((_, i) => i)
      .filter((i) => !deltakere[i].ute && deltakere[i].stack === 0)
      .sort((a, b) => hand.seter[a].start - hand.seter[b].start || a - b)
    nyeUte.forEach((i, k) => {
      deltakere[i].ute = true
      deltakere[i].plass = igjenFor - k
    })
    const igjen = deltakere.filter((d) => !d.ute)
    if (igjen.length === 1) {
      igjen[0].plass = 1
      ferdig = true
    }
  } else {
    // Cash: botene kjøper inn igjen av seg selv. Du velger selv (kjopInn eller avsluttOkt).
    for (const d of deltakere)
      if (d.bot && d.stack === 0) {
        d.stack = CASH.start
        d.innkjop += CASH.start
      }
  }
  return { ...okt, deltakere, hand, ferdig }
}

// Cash: kjøp inn igjen når du har gått tom.
export function kjopInn(okt: Okt): Okt {
  const meg = okt.deltakere[0]
  if (okt.form !== 'cash' || okt.ferdig || handPagar(okt) || meg.stack > 0) throw new Error('Kan ikke kjøpe inn nå')
  const deltakere = okt.deltakere.map((d, i) => (i === 0 ? { ...d, stack: CASH.start, innkjop: d.innkjop + CASH.start } : d))
  return { ...okt, deltakere }
}

// Cash: reis deg fra bordet (mellom hender).
export function avsluttOkt(okt: Okt): Okt {
  if (handPagar(okt)) throw new Error('Vent til hånden er ferdig')
  return { ...okt, ferdig: true }
}

// Ditt resultat: cash = stack minus alt du har kjøpt inn for.
export const resultatCash = (okt: Okt): number => okt.deltakere[0].stack - okt.deltakere[0].innkjop
