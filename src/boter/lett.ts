import type { Syn } from '../motor/syn'
import type { Handling } from '../motor/tilstand'
import type { Tilfeldig } from '../motor/tilfeldig'
import { chen, treff } from './styrke'

// Lett bot (PRODUCT.md §6): spiller mange hender, caller mye, bløffer nesten aldri.
// Før flop: Chen-poeng. Etter flop: har hullkortene truffet (par, to par, tre like+)?

// Bet eller raise med ønsket økning over det som nå må calles, holdt innenfor det lovlige.
export function ok(syn: Syn, okning: number): Handling | null {
  const v = syn.lovlige
  const spenn = v?.bet ?? v?.raise
  if (!v || !spenn) return null
  const til = Math.min(Math.max(Math.round(syn.hoyeste + okning), spenn.min), spenn.max)
  return v.bet ? { type: 'bet', til } : { type: 'raise', til }
}

export function lettBot(t: Tilfeldig): (syn: Syn) => Handling {
  return (syn: Syn): Handling => {
    const v = syn.lovlige
    if (!v) throw new Error('Ikke denne spillerens tur')
    const tilCall = v.call ?? 0
    const pott = syn.totalPott
    const r = t()
    const check: Handling = { type: 'check' }
    const fold: Handling = { type: 'fold' }
    const pass = v.check ? check : fold
    const call: Handling = v.call !== null ? { type: 'call' } : pass

    if (syn.fase === 'preflop') {
      const c = chen(syn.mineKort)
      if (c >= 10 && r < 0.7) return ok(syn, syn.hoyeste * 2) ?? call
      if (v.check) return check
      if (c >= 7) return call
      if (c >= 4 && tilCall <= 4 * syn.blinds.big) return call
      if (c >= 1 && tilCall <= syn.blinds.big) return call
      return fold
    }

    switch (treff(syn.mineKort, syn.board)) {
      case 3:
        return r < 0.7 ? (ok(syn, pott / 2) ?? call) : call
      case 2:
        if (v.check) return r < 0.35 ? (ok(syn, pott / 2) ?? check) : check
        return tilCall <= pott || r < 0.5 ? call : fold
      case 1:
        if (v.check) return check
        return tilCall <= pott / 2 ? call : fold
      default:
        if (v.check) return r < 0.1 ? (ok(syn, pott / 2) ?? check) : check
        return tilCall <= pott / 4 && r < 0.35 ? call : fold
    }
  }
}
