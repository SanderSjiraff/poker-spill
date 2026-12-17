import { RANGNAVN, beskriv, besteFem, flertall, verdi } from '../motor/handverdi'
import { FARGESYMBOL, RANGTEGN, farge, rang, type Kort } from '../motor/kort'
import type { Syn } from '../motor/syn'
import type { Hendelse } from '../motor/tilstand'

// Tekst og tall til skjermen. Pokerord på engelsk, resten på norsk (PRODUCT.md §2).

export const kortTekst = (k: Kort): string => {
  const r = RANGTEGN[rang(k) - 2]
  return (r === 'T' ? '10' : r) + FARGESYMBOL[farge(k)]
}
export const erRod = (k: Kort): boolean => farge(k) === 1 || farge(k) === 2
const kortListe = (kort: readonly Kort[]) => kort.map(kortTekst).join(' ')

type HandlingHendelse = Extract<Hendelse, { type: 'handling' }>

export function handlingEtikett(h: Pick<HandlingHendelse, 'handling' | 'til' | 'belop' | 'allIn'>): string {
  if (h.handling === 'fold') return 'Fold'
  if (h.handling === 'check') return 'Check'
  if (h.allIn) return `All-in ${h.til}`
  if (h.handling === 'call') return `Call ${h.belop}`
  if (h.handling === 'bet') return `Bet ${h.til}`
  return `Raise to ${h.til}`
}

export type BobleType = 'fold' | 'check' | 'call' | 'bet' | 'allin' | 'vinn' | 'vis'
export type Boble = { tekst: string; type: BobleType; nr: number } // nr: plassen i loggen (ny boble = ny nr)

// Siste handling per sete i denne innsatsrunden (tømmes når nye kort kommer).
export function bobler(syn: Syn): (Boble | null)[] {
  const ut: (Boble | null)[] = syn.spillere.map(() => null)
  syn.logg.forEach((h, nr) => {
    if (h.type === 'kort') ut.fill(null)
    if (h.type !== 'handling') return
    const type: BobleType = h.allIn ? 'allin' : h.handling === 'raise' ? 'bet' : h.handling
    ut[h.sete] = { tekst: handlingEtikett(h), type, nr }
  })
  return ut
}

// Hva hvert sete la i potten i hver innsatsrunde (preflop, flop, turn, river), etter retur.
// Brukes til å la chipsene gli inn i potten når en runde er ferdig.
export function innsatsPerRunde(syn: Syn): number[][] {
  const runder = [syn.spillere.map(() => 0)]
  for (const h of syn.logg) {
    const na = runder[runder.length - 1]
    if (h.type === 'kort') runder.push(syn.spillere.map(() => 0))
    else if (h.type === 'blind' || h.type === 'handling') na[h.sete] += h.belop
    else if (h.type === 'retur') na[h.sete] -= h.belop
  }
  return runder
}

// Kortene som vant hovedpotten ved showdown: vinnerens beste fem. null uten showdown.
export function vinnerKort(syn: Syn): Set<Kort> | null {
  const pott = syn.resultat?.potter[0]
  if (!syn.resultat?.showdown || !pott || pott.verdi === null) return null
  const kort = syn.spillere[pott.vinnere[0]].kort
  if (!kort) return null
  return new Set(besteFem([...kort, ...syn.board]))
}

const navnListe = (navn: string[]) =>
  navn.length <= 1 ? (navn[0] ?? '') : `${navn.slice(0, -1).join(', ')} og ${navn[navn.length - 1]}`

export function loggLinjer(syn: Syn): string[] {
  const navn = (i: number) => syn.spillere[i].navn
  let blinds = 0
  let potter = 0
  return syn.logg.map((h) => {
    switch (h.type) {
      case 'blind':
        return `${navn(h.sete)}: ${blinds++ === 0 ? 'Small blind' : 'Big blind'} ${h.belop}${h.allIn ? ' (all-in)' : ''}`
      case 'handling':
        return `${navn(h.sete)}: ${handlingEtikett(h)}`
      case 'kort':
        return `${h.fase[0].toUpperCase() + h.fase.slice(1)}: ${kortListe(h.kort)}`
      case 'retur':
        return `${navn(h.sete)} får tilbake ${h.belop}`
      case 'vis':
        return `${navn(h.sete)} viser ${kortListe(h.kort)} – ${beskriv(h.verdi)}`
      case 'pott':
        return pottLinje(h, navn, potter++)
    }
  })
}

function pottLinje(h: Extract<Hendelse, { type: 'pott' }>, navn: (i: number) => string, nr: number) {
  const hvilken = nr === 0 ? '' : ' (side pot)'
  const med = h.verdi !== null ? ` med ${beskriv(h.verdi)}` : ''
  if (h.vinnere.length === 1) return `${navn(h.vinnere[0])} vinner ${h.belop}${hvilken}${med}`
  return `${navnListe(h.vinnere.map(navn))} deler ${h.belop}${hvilken}${med}`
}

// Linjene som vises når hånden er ferdig: hvem vant hva.
export function resultatLinjer(syn: Syn): string[] {
  const navn = (i: number) => syn.spillere[i].navn
  return syn.logg
    .filter((h) => h.type === 'pott')
    .map((h, i) => pottLinje(h, navn, i))
}

export function vinnere(syn: Syn): Set<number> {
  return new Set(syn.resultat?.potter.flatMap((p) => p.vinnere) ?? [])
}

// Hurtigknapper for bet/raise: Min, ½ pot, Pot, All-in. «til»-beløp innenfor det lovlige.
export function forslag(syn: Syn): { navn: string; til: number }[] {
  const v = syn.lovlige
  const spenn = v?.bet ?? v?.raise
  if (!v || !spenn) return []
  const pottEtterCall = syn.totalPott + (v.call ?? 0)
  const tilFor = (andel: number) => syn.hoyeste + Math.round(pottEtterCall * andel)
  const ut: { navn: string; til: number }[] = []
  for (const [navn, til] of [
    ['Min', spenn.min],
    ['½ pot', tilFor(0.5)],
    ['¾ pot', tilFor(0.75)],
    ['Pot', tilFor(1)],
    ['All-in', spenn.max],
  ] as const) {
    if (til < spenn.min || til > spenn.max || ut.some((f) => f.til === til)) continue
    ut.push({ navn, til })
  }
  return ut
}

// Navnet på hånden din akkurat nå. Før flop: «Pocket Aces», «Ace-King suited».
export function minHand(mine: readonly Kort[], board: readonly Kort[]): string | null {
  if (mine.length !== 2) return null
  if (board.length >= 3) return beskriv(verdi([...mine, ...board]))
  const [a, b] = [rang(mine[0]), rang(mine[1])].sort((x, y) => y - x)
  if (a === b) return `Pocket ${flertall(a)}`
  return `${RANGNAVN[a]}-${RANGNAVN[b]} ${farge(mine[0]) === farge(mine[1]) ? 'suited' : 'offsuit'}`
}

// +/−-knappene: hopp til neste hele antall big blinds i den retningen, innenfor det lovlige.
export function steg(til: number, retning: 1 | -1, big: number, spenn: { min: number; max: number }): number {
  const neste = retning > 0 ? (Math.floor(til / big) + 1) * big : (Math.ceil(til / big) - 1) * big
  return Math.min(Math.max(neste, spenn.min), spenn.max)
}
