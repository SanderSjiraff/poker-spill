import type { Kort } from './kort'

// Håndverdi (PRODUCT.md §3): beste hånd av 5–7 kort som ett heltall. Større tall = bedre hånd,
// likt tall = like gode (delt pott). Den skal være rask, for botene kaller den mange tusen
// ganger per valg når de regner ut vinnersjansen.
//
// Oppbygging: handtype · 2^20, så opptil fem ranger à 4 bit (viktigst først):
//   bit 20–23   handtype 0–8
//   bit 16–19   1. rang   (f.eks. trippelen i et hus)
//   bit 12–15   2. rang   (paret i huset)
//   bit  8–11, 4–7, 0–3   resten (sidekort), 0 hvis ubrukt
export type Handverdi = number

export const HANDTYPER = [
  'High card',
  'Pair',
  'Two pair',
  'Three of a kind',
  'Straight',
  'Flush',
  'Full house',
  'Four of a kind',
  'Straight flush',
] as const
export type Handtype = (typeof HANDTYPER)[number]

export const handtype = (v: Handverdi): number => v >>> 20
export const handnavn = (v: Handverdi): Handtype => HANDTYPER[handtype(v)]

// Bit b i en rangmaske = rang b + 2. STRAIGHT[maske] = høyeste rang i beste straight, 0 = ingen.
const STRAIGHT = new Uint8Array(1 << 13)
for (let maske = 0; maske < STRAIGHT.length; maske++) {
  for (let hoy = 14; hoy >= 6; hoy--) {
    const m = 0b11111 << (hoy - 6)
    if ((maske & m) === m) {
      STRAIGHT[maske] = hoy
      break
    }
  }
  if (!STRAIGHT[maske] && (maske & 0x100f) === 0x100f) STRAIGHT[maske] = 5 // A-2-3-4-5
}

// De n høyeste rangene i masken, pakket 4 bit hver (høyeste først). Mangler det ranger, fylles det med 0.
function topp(maske: number, n: number): number {
  let v = 0
  let igjen = n
  for (let b = 12; b >= 0 && igjen > 0; b--)
    if (maske & (1 << b)) {
      v = (v << 4) | (b + 2)
      igjen--
    }
  return v << (4 * igjen)
}

// Gjenbrukes mellom kall (JavaScript kjører én ting om gangen), så det lages ingen nye lister.
const antall = new Uint8Array(13)
const fargeMaske = new Uint16Array(4)
const fargeAntall = new Uint8Array(4)

// Kortene må være 5–7 ulike kort. Det sjekkes ikke at de er ulike (det koster tid); motoren sørger for det.
export function verdi(kort: readonly Kort[]): Handverdi {
  if (kort.length < 5 || kort.length > 7) throw new Error(`Håndverdi trenger 5–7 kort, fikk ${kort.length}`)
  antall.fill(0)
  fargeMaske.fill(0)
  fargeAntall.fill(0)
  let rangMaske = 0
  for (const k of kort) {
    const r = k >> 2
    const f = k & 3
    antall[r]++
    fargeMaske[f] |= 1 << r
    fargeAntall[f]++
    rangMaske |= 1 << r
  }

  // Med høyst 7 kort kan bare én farge ha 5 eller flere.
  let flush = -1
  for (let f = 0; f < 4; f++) if (fargeAntall[f] >= 5) flush = f
  if (flush >= 0) {
    const sf = STRAIGHT[fargeMaske[flush]]
    if (sf) return (8 << 20) | (sf << 16)
  }

  let fire = -1
  let tre1 = -1
  let tre2 = -1
  let par1 = -1
  let par2 = -1
  for (let r = 12; r >= 0; r--) {
    const a = antall[r]
    if (a === 4) fire = r
    else if (a === 3) {
      if (tre1 < 0) tre1 = r
      else if (tre2 < 0) tre2 = r
    } else if (a === 2) {
      if (par1 < 0) par1 = r
      else if (par2 < 0) par2 = r
    }
  }

  if (fire >= 0) return (7 << 20) | ((fire + 2) << 16) | (topp(rangMaske & ~(1 << fire), 1) << 12)
  if (tre1 >= 0 && (tre2 >= 0 || par1 >= 0)) {
    const par = Math.max(tre2, par1) // to trippeler: den laveste brukes som par
    return (6 << 20) | ((tre1 + 2) << 16) | ((par + 2) << 12)
  }
  if (flush >= 0) return (5 << 20) | topp(fargeMaske[flush], 5)
  const st = STRAIGHT[rangMaske]
  if (st) return (4 << 20) | (st << 16)
  if (tre1 >= 0) return (3 << 20) | ((tre1 + 2) << 16) | (topp(rangMaske & ~(1 << tre1), 2) << 8)
  if (par2 >= 0) {
    // Tre par: det tredje paret kan bli sidekort, og det er med i masken.
    const rest = rangMaske & ~(1 << par1) & ~(1 << par2)
    return (2 << 20) | ((par1 + 2) << 16) | ((par2 + 2) << 12) | (topp(rest, 1) << 8)
  }
  if (par1 >= 0) return (1 << 20) | ((par1 + 2) << 16) | (topp(rangMaske & ~(1 << par1), 3) << 4)
  return topp(rangMaske, 5)
}

// Indeksene til de beste hendene (flere ved delt pott).
// De fem kortene som gir beste hånd av 5–7 kort (til å løfte fram vinnerkortene på skjermen).
// Gir flere kombinasjoner samme verdi, velges den første.
export function besteFem(kort: readonly Kort[]): Kort[] {
  if (kort.length <= 5) return [...kort]
  const mal = verdi(kort)
  const valgt: Kort[] = []
  const finn = (fra: number): boolean => {
    if (valgt.length === 5) return verdi(valgt) === mal
    for (let i = fra; i <= kort.length - (5 - valgt.length); i++) {
      valgt.push(kort[i])
      if (finn(i + 1)) return true
      valgt.pop()
    }
    return false
  }
  finn(0)
  return valgt
}

export function beste(verdier: readonly Handverdi[]): number[] {
  const maks = Math.max(...verdier)
  return verdier.flatMap((v, i) => (v === maks ? [i] : []))
}

// --- Tekst til skjermen (engelske pokerord, PRODUCT.md §2) -----------------

export const RANGNAVN = ['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace']
export const flertall = (r: number) => (r === 6 ? 'Sixes' : RANGNAVN[r] + 's')
const rangNr = (v: Handverdi, plass: number) => (v >>> (16 - 4 * plass)) & 15

// «Full house, Kings full of Fives», «Straight, Five high», «Royal flush».
export function beskriv(v: Handverdi): string {
  const [a, b] = [rangNr(v, 0), rangNr(v, 1)]
  switch (handtype(v)) {
    case 8:
      return a === 14 ? 'Royal flush' : `Straight flush, ${RANGNAVN[a]} high`
    case 7:
      return `Four of a kind, ${flertall(a)}`
    case 6:
      return `Full house, ${flertall(a)} full of ${flertall(b)}`
    case 5:
      return `Flush, ${RANGNAVN[a]} high`
    case 4:
      return `Straight, ${RANGNAVN[a]} high`
    case 3:
      return `Three of a kind, ${flertall(a)}`
    case 2:
      return `Two pair, ${flertall(a)} and ${flertall(b)}`
    case 1:
      return `Pair of ${flertall(a)}`
    default:
      return `High card, ${RANGNAVN[a]}`
  }
}
