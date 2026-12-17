// Potter (PRODUCT.md §4): hovedpott og sidepotter ut fra hva hver har satset i hånden.
// Rene funksjoner på lister indeksert per sete.

export type Pott = { belop: number; deltakere: number[] } // deltakere = seter som kan vinne potten

// Det den som satset mest, har satset over nest høyeste, er det ingen som har callet.
// Det går tilbake og er ikke med i noen pott.
export function ikkeCallet(bidrag: readonly number[]): { sete: number; belop: number } | null {
  let topp = -1
  for (let i = 0; i < bidrag.length; i++) if (topp < 0 || bidrag[i] > bidrag[topp]) topp = i
  if (topp < 0) return null
  const nest = Math.max(0, ...bidrag.filter((_, i) => i !== topp))
  return bidrag[topp] > nest ? { sete: topp, belop: bidrag[topp] - nest } : null
}

// Lag potter. Sidepotter deles bare der noen er all-in: hvert all-in-beløp er et tak, og en
// all-in-spiller kan bare vinne lagene opp til sitt eget tak. Det som er over siste all-in,
// er en pott for dem som fortsatt har chips. Chips fra dem som har foldet, er med i beløpet,
// men de kan ikke vinne. Gir samme svar underveis i hånden (før alle har callet) som på slutten.
export function lagPotter(bidrag: readonly number[], iHanden: readonly boolean[], allIn: readonly boolean[]): Pott[] {
  const nivaer = [...new Set(bidrag.filter((b, i) => iHanden[i] && allIn[i] && b > 0))].sort((a, b) => a - b)
  const potter: Pott[] = []
  let forrige = 0
  for (const niva of nivaer) {
    let belop = 0
    for (const b of bidrag) belop += Math.min(Math.max(b - forrige, 0), niva - forrige)
    const deltakere = bidrag.flatMap((b, i) => (iHanden[i] && !(allIn[i] && b < niva) ? [i] : []))
    if (belop > 0) potter.push({ belop, deltakere })
    forrige = niva
  }
  const rest = bidrag.reduce((s, b) => s + Math.max(b - forrige, 0), 0)
  if (rest > 0) {
    const deltakere = bidrag.flatMap((_, i) => (iHanden[i] && !allIn[i] ? [i] : []))
    if (deltakere.length) potter.push({ belop: rest, deltakere })
    // Skal ikke skje (chips over alle all-in fra noen som har foldet), men ingen chips skal forsvinne.
    else if (potter.length) potter[potter.length - 1].belop += rest
  }
  return potter
}

// Setene i rekkefølge fra første til venstre for knappen og rundt.
export function fraVenstreForKnapp(antall: number, knapp: number): number[] {
  return Array.from({ length: antall }, (_, i) => (knapp + 1 + i) % antall)
}

// Del en pott likt. Chips som blir til overs, går én og én til vinnerne i rekkefølgen gitt
// (første vinner til venstre for knappen først).
export function delPott(belop: number, vinnere: readonly number[]): number[] {
  const andel = Math.floor(belop / vinnere.length)
  const rest = belop % vinnere.length
  return vinnere.map((_, i) => andel + (i < rest ? 1 : 0))
}
