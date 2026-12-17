import { heltall, type Tilfeldig } from './tilfeldig'

// Et kort er et heltall 0–51: kort = (rang − 2) · 4 + farge (PRODUCT.md §3).
// Rang 2–14 (14 = ess), farge 0–3 = kløver, ruter, hjerter, spar.
// Heltall er raske å regne med i håndverdien og enkle å lagre.
export type Kort = number

export const RANGTEGN = '23456789TJQKA'
export const FARGETEGN = 'cdhs' // som i «As», «Td»: clubs, diamonds, hearts, spades
export const FARGESYMBOL = ['♣', '♦', '♥', '♠'] as const

export const rang = (k: Kort): number => (k >> 2) + 2
export const farge = (k: Kort): number => k & 3

export function lagKort(rang: number, farge: number): Kort {
  if (!Number.isInteger(rang) || rang < 2 || rang > 14) throw new Error(`Ugyldig rang: ${rang}`)
  if (!Number.isInteger(farge) || farge < 0 || farge > 3) throw new Error(`Ugyldig farge: ${farge}`)
  return (rang - 2) * 4 + farge
}

// «As» = spar ess, «Td» = ruter ti.
export function tilTekst(k: Kort): string {
  return RANGTEGN[rang(k) - 2] + FARGETEGN[farge(k)]
}

export function fraTekst(tekst: string): Kort {
  const r = RANGTEGN.indexOf(tekst[0]?.toUpperCase() ?? '')
  const f = FARGETEGN.indexOf(tekst[1]?.toLowerCase() ?? '')
  if (tekst.length !== 2 || r < 0 || f < 0) throw new Error(`Ugyldig kort: «${tekst}»`)
  return r * 4 + f
}

// «As Kd 7h» → tre kort. Praktisk i tester.
export function kortene(tekst: string): Kort[] {
  const deler = tekst.trim().split(/\s+/).filter(Boolean)
  const kort = deler.map(fraTekst)
  if (new Set(kort).size !== kort.length) throw new Error(`Samme kort flere ganger: «${tekst}»`)
  return kort
}

export const nyKortstokk = (): Kort[] => Array.from({ length: 52 }, (_, i) => i)

// Fisher–Yates. Gir en ny liste; den gamle endres ikke.
export function stokk(kort: readonly Kort[], tilfeldig: Tilfeldig): Kort[] {
  const ut = [...kort]
  for (let i = ut.length - 1; i > 0; i--) {
    const j = heltall(tilfeldig, i + 1)
    ;[ut[i], ut[j]] = [ut[j], ut[i]]
  }
  return ut
}
