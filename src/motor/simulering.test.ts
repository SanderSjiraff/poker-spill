import { describe, expect, it } from 'vitest'
import { tilfeldigBot } from '../boter/tilfeldig'
import { lovligeValg, nesteKnapp, nyHand, utfor } from './regler'
import { synFor } from './syn'
import { heltall, medFro } from './tilfeldig'
import { kanHandle, type Hand, type Handling } from './tilstand'

// PRODUCT.md §9: 10 000 tilfeldige hender i turneringer med 2–6 spillere, tilfeldige stacker og
// blinds, til én står igjen. Tilfeldige boter velger blant de lovlige handlingene. Etter hver
// handling sjekkes reglene som alltid skal holde.

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

function sjekkUnderveis(h: Hand, total: number) {
  expect(sum(h.seter.map((s) => s.stack + s.satsetHand))).toBe(total)
  for (const s of h.seter) expect(s.stack).toBeGreaterThanOrEqual(0)
  if (h.fase !== 'ferdig') {
    expect(h.tur).not.toBeNull()
    expect(kanHandle(h.seter[h.tur!])).toBe(true)
  }
  const alle = [...h.seter.flatMap((s) => s.kort), ...h.board, ...h.brent, ...h.kortstokk]
  expect(new Set(alle).size).toBe(52)
}

// Et ulovlig valg i samme situasjon, om det finnes et. Skal alltid avvises.
function ulovlig(h: Hand): Handling | null {
  const v = lovligeValg(h)!
  if (!v.check) return { type: 'check' }
  if (v.raise) return { type: 'raise', til: v.raise.min - 1 }
  if (v.bet) return { type: 'bet', til: v.bet.max + 1 }
  return { type: 'call' } // check er lov, så det er ingenting å calle
}

describe('simulering', () => {
  it('10 000 tilfeldige hender følger reglene', () => {
    const t = medFro(20261217)
    const bot = tilfeldigBot(t)
    const dekning = { showdown: 0, utenShowdown: 0, sidepott: 0, deltPott: 0, retur: 0, ikkeGjenapnet: 0, headsUp: 0, seksSeter: 0 }
    let hender = 0
    let maksHandlinger = 0

    while (hender < 10_000) {
      const antall = 2 + heltall(t, 5)
      const small = 1 + heltall(t, 5)
      const blinds = { small, big: small * (1 + heltall(t, 3)) }
      let stacks = Array.from({ length: antall }, () => 1 + heltall(t, heltall(t, 2) ? 40 : 400))
      const total = sum(stacks)
      let knapp = 0

      while (stacks.filter((s) => s > 0).length >= 2 && hender < 10_000) {
        let h = nyHand({
          spillere: stacks.map((stack, i) => ({ navn: `S${i}`, stack })),
          knapp,
          blinds,
          fro: heltall(t, 2 ** 32),
          nr: ++hender,
        })
        const inne = h.seter.filter((s) => s.iHand).length
        if (inne === 2) dekning.headsUp++
        if (inne === 6) dekning.seksSeter++

        let handlinger = 0
        while (h.fase !== 'ferdig') {
          sjekkUnderveis(h, total)
          const v = lovligeValg(h)!
          const s = h.seter[h.tur!]
          if (s.svartePaa >= 0 && v.raise === null && v.call !== null && s.stack > v.call) dekning.ikkeGjenapnet++

          const feil = ulovlig(h)
          if (feil) expect(() => utfor(h, h.tur!, feil)).toThrow()

          const syn = synFor(h, h.tur!)
          expect(sum(syn.potter.map((p) => p.belop))).toBe(syn.totalPott)
          expect(syn.spillere.filter((x) => x.kort !== null).map((x) => x.sete)).toEqual([h.tur]) // bare egne kort
          h = utfor(h, h.tur!, bot(syn))
          handlinger++
          expect(handlinger).toBeLessThan(200)
        }
        maksHandlinger = Math.max(maksHandlinger, handlinger)

        sjekkUnderveis(h, total)
        const r = h.resultat!
        expect(sum(r.netto)).toBe(0)
        expect(sum(h.seter.map((s) => s.stack))).toBe(total)
        const igjen = h.seter.filter((s) => s.iHand && !s.foldet).length
        if (r.showdown) {
          dekning.showdown++
          expect(h.board).toHaveLength(5)
          expect(igjen).toBeGreaterThanOrEqual(2)
        } else {
          dekning.utenShowdown++
          expect(igjen).toBe(1)
        }
        if (r.potter.length > 1) dekning.sidepott++
        if (r.potter.some((p) => p.vinnere.length > 1)) dekning.deltPott++
        if (h.logg.some((x) => x.type === 'retur')) dekning.retur++
        for (const p of r.potter) {
          expect(sum(p.andeler)).toBe(p.belop)
          for (const v of p.vinnere) expect(p.deltakere).toContain(v)
        }

        stacks = h.seter.map((s) => s.stack)
        if (stacks.filter((s) => s > 0).length >= 2) knapp = nesteKnapp(stacks, knapp)
      }
    }

    // Testen skal faktisk ha vært innom de vanskelige tilfellene.
    for (const [hva, n] of Object.entries(dekning)) expect(n, hva).toBeGreaterThan(0)
    console.log('Dekning:', dekning, 'maks handlinger i én hånd:', maksHandlinger)
  }, 60_000)
})
