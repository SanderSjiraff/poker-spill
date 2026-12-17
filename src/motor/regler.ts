import { beste, verdi } from './handverdi'
import { nyKortstokk, stokk, type Kort } from './kort'
import { delPott, fraVenstreForKnapp, ikkeCallet, lagPotter, type Pott } from './potter'
import { medFro } from './tilfeldig'
import {
  aktiv,
  erAllIn,
  kanHandle,
  type Blinds,
  type Hand,
  type Handling,
  type LovligeValg,
  type PottResultat,
  type Sete,
  type Spenn,
} from './tilstand'

// Reglene for én hånd No-Limit Texas Hold'em (PRODUCT.md §4).
// nyHand() deler ut og legger blinds, lovligeValg() sier hva den som skal handle kan gjøre,
// og utfor() gjør én handling og gir en ny Hand. Den gamle endres aldri.
//
// Forenklinger, bevisst:
// - Knappen flytter seg alltid til neste spiller med chips (ingen «dead button»).
// - Flere korte all-in som til sammen blir en full raise, åpner ikke runden igjen.
// - Alle hender som er med til showdown, vises.

export const MAKS_SETER = 6

export type NyHand = {
  spillere: { navn: string; stack: number }[] // per sete; stack 0 = ikke med i hånden
  knapp: number // må være et sete med chips
  blinds: Blinds
  fro: number
  nr?: number
  // For tester: bestemte hullkort per sete og/eller board. Resten trekkes fra stokken.
  rigg?: { hullkort?: (Kort[] | null)[]; board?: Kort[] }
}

// --- Hjelpere ----------------------------------------------------------------

function nesteSete(seter: readonly Sete[], fra: number, test: (s: Sete) => boolean): number {
  for (let i = 1; i <= seter.length; i++) {
    const j = (fra + i) % seter.length
    if (test(seter[j])) return j
  }
  return -1
}

function krevHeltall(x: number, min: number, hva: string) {
  if (!Number.isInteger(x) || x < min) throw new Error(`Ugyldig ${hva}: ${x}`)
}

const innenfor = (til: number, spenn: Spenn) => Number.isInteger(til) && til >= spenn.min && til <= spenn.max

// Legg chips fra stacken i potten (aldri mer enn spilleren har).
function legg(s: Sete, belop: number): number {
  const lagt = Math.min(belop, s.stack)
  s.stack -= lagt
  s.satsetRunde += lagt
  s.satsetHand += lagt
  return lagt
}

// Neste knapp: første sete etter denne som har chips. −1 hvis ingen.
export function nesteKnapp(stacks: readonly number[], knapp: number): number {
  for (let i = 1; i <= stacks.length; i++) {
    const j = (knapp + i) % stacks.length
    if (stacks[j] > 0) return j
  }
  return -1
}

// Hvem som legger blinds. Heads-up legger knappen small blind.
export function blindSeter(seter: readonly Sete[], knapp: number): { sb: number; bb: number } {
  const inne = seter.filter((s) => s.iHand).length
  const sb = inne === 2 ? knapp : nesteSete(seter, knapp, (s) => s.iHand)
  return { sb, bb: nesteSete(seter, sb, (s) => s.iHand) }
}

// --- Ny hånd -----------------------------------------------------------------

export function nyHand(opp: NyHand): Hand {
  const { spillere, knapp, blinds, fro } = opp
  if (spillere.length < 2 || spillere.length > MAKS_SETER) throw new Error(`Bordet har 2–${MAKS_SETER} seter`)
  spillere.forEach((p) => krevHeltall(p.stack, 0, 'stack'))
  krevHeltall(blinds.small, 1, 'small blind')
  krevHeltall(blinds.big, blinds.small, 'big blind')
  if (spillere.filter((p) => p.stack > 0).length < 2) throw new Error('Minst to spillere må ha chips')
  if (!(spillere[knapp]?.stack > 0)) throw new Error(`Knappen må sitte hos en spiller med chips: ${knapp}`)

  const seter: Sete[] = spillere.map((p) => ({
    navn: p.navn,
    start: p.stack,
    stack: p.stack,
    kort: [],
    iHand: p.stack > 0,
    foldet: false,
    satsetRunde: 0,
    satsetHand: 0,
    svartePaa: -1,
  }))

  // Kortene. Riggede kort tas ut av stokken først, så resten stokkes med frøet.
  const riggHull = opp.rigg?.hullkort ?? []
  const riggBoard = opp.rigg?.board ?? []
  const brukt = [...riggHull.flatMap((k) => k ?? []), ...riggBoard]
  if (new Set(brukt).size !== brukt.length) throw new Error('Samme kort er rigget flere ganger')
  if (riggBoard.length > 5) throw new Error('Board har høyst 5 kort')
  let stokken = stokk(
    nyKortstokk().filter((k) => !brukt.includes(k)),
    medFro(fro),
  )
  const trekk = (n: number) => {
    const ut = stokken.slice(0, n)
    stokken = stokken.slice(n)
    return ut
  }
  for (const i of fraVenstreForKnapp(seter.length, knapp)) {
    if (!seter[i].iHand) continue
    const rigget = riggHull[i]
    if (rigget && rigget.length !== 2) throw new Error(`Sete ${i} må ha 2 riggede kort`)
    seter[i].kort = rigget ?? trekk(2)
  }
  // Rekkefølgen kortene trekkes i senere: brent, flop ×3, brent, turn, brent, river.
  const boardKort = [...riggBoard, ...trekk(5 - riggBoard.length)]
  const kortstokk = [trekk(1)[0], ...boardKort.slice(0, 3), trekk(1)[0], boardKort[3], trekk(1)[0], boardKort[4], ...stokken]

  const hand: Hand = {
    nr: opp.nr ?? 1,
    fro,
    blinds: { ...blinds },
    knapp,
    seter,
    kortstokk,
    brent: [],
    board: [],
    fase: 'preflop',
    tur: null,
    hoyeste: blinds.big, // det som må calles er hele big blind, også om big blind er all-in for mindre
    minsteRaise: blinds.big,
    teller: 0,
    logg: [],
    resultat: null,
  }

  const { sb, bb } = blindSeter(seter, knapp)
  for (const [sete, blind] of [
    [sb, blinds.small],
    [bb, blinds.big],
  ] as const) {
    const belop = legg(seter[sete], blind)
    hand.logg.push({ type: 'blind', sete, belop, allIn: seter[sete].stack === 0 })
  }

  fortsett(hand, bb)
  return hand
}

// --- Lovlige valg ------------------------------------------------------------

export function lovligeValg(hand: Hand): LovligeValg | null {
  if (hand.tur === null) return null
  const s = hand.seter[hand.tur]
  const tilCall = hand.hoyeste - s.satsetRunde
  const maks = s.satsetRunde + s.stack
  // Økning er lov hvis runden er åpen for spilleren, spilleren har mer enn det som må calles,
  // og noen andre kan svare (å satse mot bare all-in-spillere gir ingen mening).
  const kanOke =
    s.svartePaa < hand.teller && s.stack > tilCall && hand.seter.some((o) => o !== s && kanHandle(o))
  return {
    fold: true,
    check: tilCall === 0,
    call: tilCall > 0 ? Math.min(tilCall, s.stack) : null,
    bet: kanOke && hand.hoyeste === 0 ? { min: Math.min(hand.blinds.big, maks), max: maks } : null,
    raise: kanOke && hand.hoyeste > 0 ? { min: Math.min(hand.hoyeste + hand.minsteRaise, maks), max: maks } : null,
  }
}

// --- Gjøre en handling -------------------------------------------------------

export function utfor(hand: Hand, sete: number, handling: Handling): Hand {
  if (hand.fase === 'ferdig') throw new Error('Hånden er ferdig')
  if (hand.tur !== sete) throw new Error(`Det er ikke sete ${sete} sin tur (tur: ${hand.tur})`)
  const valg = lovligeValg(hand)!
  const ny = structuredClone(hand)
  const s = ny.seter[sete]
  const for_ = s.stack

  switch (handling.type) {
    case 'fold':
      s.foldet = true
      break
    case 'check':
      if (!valg.check) throw new Error('Kan ikke checke når noen har satset')
      break
    case 'call':
      if (valg.call === null) throw new Error('Ingenting å calle')
      legg(s, valg.call)
      break
    case 'bet':
    case 'raise': {
      const spenn = valg[handling.type]
      if (!spenn) throw new Error(`${handling.type} er ikke lov nå`)
      if (!innenfor(handling.til, spenn))
        throw new Error(`${handling.type} til ${handling.til} er utenfor ${spenn.min}–${spenn.max}`)
      const okning = handling.til - ny.hoyeste
      legg(s, handling.til - s.satsetRunde)
      if (okning >= ny.minsteRaise) {
        // Full bet/raise: åpner runden igjen for alle som allerede har handlet.
        ny.minsteRaise = okning
        ny.teller++
      }
      ny.hoyeste = handling.til
      break
    }
    default:
      throw new Error(`Ukjent handling: ${JSON.stringify(handling)}`)
  }

  s.svartePaa = ny.teller
  ny.logg.push({
    type: 'handling',
    sete,
    handling: handling.type,
    belop: for_ - s.stack,
    til: s.satsetRunde,
    allIn: s.stack === 0 && handling.type !== 'fold',
  })
  fortsett(ny, sete)
  return ny
}

// --- Videre: ny runde, nye kort, showdown --------------------------------------

// Runden er over når ingen trenger å handle mer.
function rundeFerdig(hand: Hand): boolean {
  const kan = hand.seter.filter(kanHandle)
  if (kan.length === 0) return true
  // Bare én kan handle, og den har matchet: ingen andre kan svare.
  if (kan.length === 1 && kan[0].satsetRunde >= hand.hoyeste) return true
  return kan.every((s) => s.svartePaa >= 0 && s.satsetRunde === hand.hoyeste)
}

const trengerHandling = (hand: Hand) => (s: Sete) =>
  kanHandle(s) && (s.svartePaa < 0 || s.satsetRunde < hand.hoyeste)

const NESTE_FASE = { preflop: 'flop', flop: 'turn', turn: 'river' } as const

// Finn hvem som skal handle, eller gå videre til neste kort / showdown. Endrer hand.
function fortsett(hand: Hand, fra: number) {
  for (;;) {
    if (hand.seter.filter(aktiv).length === 1) return avslutt(hand, false)
    if (!rundeFerdig(hand)) {
      hand.tur = nesteSete(hand.seter, fra, trengerHandling(hand))
      return
    }
    if (hand.fase === 'river' || hand.fase === 'ferdig') return avslutt(hand, true)

    const fase = NESTE_FASE[hand.fase]
    for (const s of hand.seter) {
      s.satsetRunde = 0
      s.svartePaa = -1
    }
    hand.hoyeste = 0
    hand.minsteRaise = hand.blinds.big
    hand.teller = 0
    hand.brent.push(hand.kortstokk.shift()!)
    const kort = hand.kortstokk.splice(0, fase === 'flop' ? 3 : 1)
    hand.board.push(...kort)
    hand.fase = fase
    hand.logg.push({ type: 'kort', fase, kort })
    fra = hand.knapp // etter flop handler første spiller til venstre for knappen først
  }
}

function avslutt(hand: Hand, showdown: boolean) {
  hand.tur = null
  hand.fase = 'ferdig'
  const { seter } = hand

  const retur = ikkeCallet(seter.map((s) => s.satsetHand))
  if (retur) {
    seter[retur.sete].satsetHand -= retur.belop
    seter[retur.sete].stack += retur.belop
    hand.logg.push({ type: 'retur', ...retur })
  }

  const verdier = new Map<number, number>()
  if (showdown)
    seter.forEach((s, i) => {
      if (!aktiv(s)) return
      const v = verdi([...s.kort, ...hand.board])
      verdier.set(i, v)
      hand.logg.push({ type: 'vis', sete: i, kort: s.kort, verdi: v })
    })

  const rekkefolge = fraVenstreForKnapp(seter.length, hand.knapp)
  const potter: PottResultat[] = lagPotter(
    seter.map((s) => s.satsetHand),
    seter.map(aktiv),
    seter.map(erAllIn),
  ).map((pott: Pott) => {
    let vinnere = pott.deltakere
    let v: number | null = null
    if (showdown && vinnere.length > 1) {
      const best = beste(vinnere.map((i) => verdier.get(i)!))
      vinnere = best.map((j) => vinnere[j])
      v = verdier.get(vinnere[0])!
    } else if (showdown) v = verdier.get(vinnere[0]) ?? null
    vinnere = rekkefolge.filter((i) => vinnere.includes(i))
    const andeler = delPott(pott.belop, vinnere)
    vinnere.forEach((i, j) => (seter[i].stack += andeler[j]))
    hand.logg.push({ type: 'pott', belop: pott.belop, deltakere: pott.deltakere, vinnere, andeler, verdi: v })
    return { ...pott, vinnere, andeler, verdi: v }
  })

  // Alt er delt ut; det som ble satset, står nå i resultat.potter.
  for (const s of seter) {
    s.satsetRunde = 0
    s.satsetHand = 0
  }
  hand.resultat = { showdown, potter, netto: seter.map((s) => s.stack - s.start) }
}
