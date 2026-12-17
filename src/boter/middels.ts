import type { Syn } from '../motor/syn'
import type { Tilfeldig } from '../motor/tilfeldig'
import type { Handling } from '../motor/tilstand'
import { ok } from './lett'
import { vinnersjanse, vinnersjanseFoerFlop } from './vinnersjanse'

// Middels bot (PRODUCT.md §6): vinnersjanse mot tilfeldige hender, sammenlignet med pot odds.
// Personlighetene er samme bot med andre innstillinger.

export type Innstillinger = {
  loshet: number // lagt til vinnersjansen når den vurderer å calle (− = strammere)
  aggresjon: number // sjanse for å bette/raise når hånden er sterk
  bloff: number // sjanse for å bette med svak hånd når ingen har satset
  stoy: number // tilfeldig slingring i vurderingen av egen hånd
}

export const INNSTILLINGER = {
  middels: { loshet: 0, aggresjon: 0.6, bloff: 0.08, stoy: 0.03 },
  klippen: { loshet: -0.08, aggresjon: 0.25, bloff: 0.02, stoy: 0.02 },
  haien: { loshet: -0.04, aggresjon: 0.85, bloff: 0.12, stoy: 0.03 },
  synestasjonen: { loshet: 0.12, aggresjon: 0.15, bloff: 0.02, stoy: 0.05 },
  galningen: { loshet: 0.1, aggresjon: 0.9, bloff: 0.3, stoy: 0.08 },
} as const satisfies Record<string, Innstillinger>

const GANGER = 400 // utspillinger etter flop: rask nok, og omtrent ±2 prosentpoeng

// «Styrke» = vinnersjanse ganget med antall spillere i hånden: 1 er like god som en snitthånd.
const VERDI = 1.3 // bet for verdi
const RAISE = 1.6 // raise når noen har satset
// Bet og raise fra motstanderne betyr at hendene deres sjelden er tilfeldige. Sjansen mot
// tilfeldige hender opphøyes da i 1 + RESPEKT · hevinger: sterke hender taper lite, middels mye.
const RESPEKT = 0.6

export function middelsBot(t: Tilfeldig, inn: Innstillinger = INNSTILLINGER.middels): (syn: Syn) => Handling {
  return (syn: Syn): Handling => {
    const v = syn.lovlige
    if (!v) throw new Error('Ikke denne spillerens tur')
    const check: Handling = { type: 'check' }
    const fold: Handling = { type: 'fold' }

    const iHanden = syn.spillere.filter((s) => s.sete !== syn.sete && s.iHand && !s.foldet).length
    // Før flop har de fleste ikke bestemt seg ennå, og mange kommer til å folde.
    const motstandere = syn.fase === 'preflop' ? Math.min(iHanden, 2) : iHanden
    const sjanse =
      syn.fase === 'preflop'
        ? vinnersjanseFoerFlop(syn.mineKort, motstandere)
        : vinnersjanse(syn.mineKort, syn.board, motstandere, GANGER, t)
    const e = Math.min(Math.max(sjanse + (t() * 2 - 1) * inn.stoy, 0), 1)
    const styrke = e * (motstandere + 1)

    const tilCall = v.call ?? 0
    const pottEtterCall = syn.totalPott + tilCall
    // Størrelse: halv til hel pott, større jo sterkere.
    const storrelse = (min: number, maks: number) => Math.round(pottEtterCall * (min + (maks - min) * t()))
    const verdiBet = () => (styrke >= RAISE ? storrelse(0.7, 1) : storrelse(0.5, 0.75))

    if (v.check) {
      if (styrke >= VERDI && t() < inn.aggresjon) return ok(syn, verdiBet()) ?? check
      if (t() < inn.bloff) return ok(syn, storrelse(0.5, 0.75)) ?? check
      return check
    }

    const potOdds = tilCall / pottEtterCall
    const hevinger = hevingerFraAndre(syn)
    const eMot = e ** (1 + RESPEKT * hevinger)
    // Ingen har hevet før flop: raise inn i stedet for å bare calle big blind med gode hender.
    const raiseGrense = syn.fase === 'preflop' && hevinger === 0 ? VERDI : RAISE + 0.3 * hevinger
    if (styrke >= raiseGrense && t() < inn.aggresjon) {
      const raise = ok(syn, verdiBet())
      if (raise) return raise
    }
    if (eMot + inn.loshet >= potOdds) return v.call !== null ? { type: 'call' } : fold
    if (t() < inn.bloff * 0.25) return ok(syn, storrelse(0.7, 1)) ?? fold
    return fold
  }
}

// Bet og raise fra de andre: fullt i denne innsatsrunden, halvt fra tidligere runder
// (big blind teller ikke).
function hevingerFraAndre(syn: Syn): number {
  let tidligere = 0
  let n = 0
  for (const h of syn.logg) {
    if (h.type === 'kort') {
      tidligere += n
      n = 0
    }
    if (h.type === 'handling' && h.sete !== syn.sete && (h.handling === 'bet' || h.handling === 'raise')) n++
  }
  return n + tidligere / 2
}
