import { describe, expect, it } from 'vitest'
import { kortene } from './kort'
import { blindSeter, nesteKnapp, nyHand, utfor, lovligeValg, type NyHand } from './regler'
import type { Hand, Handling } from './tilstand'

const spillere = (...stacks: number[]) => stacks.map((stack, i) => ({ navn: 'ABCDEF'[i], stack }))
const ny = (stacks: number[], ekstra: Partial<NyHand> = {}) =>
  nyHand({ spillere: spillere(...stacks), knapp: 0, blinds: { small: 1, big: 2 }, fro: 1, ...ekstra })

// spill(h, 'call', 'raise 6', 'fold'): hver handling gjøres av den som har tur.
function spill(hand: Hand, ...steg: string[]): Hand {
  for (const s of steg) {
    const [type, tall] = s.split(' ')
    hand = utfor(hand, hand.tur!, (tall ? { type, til: Number(tall) } : { type }) as Handling)
  }
  return hand
}
const stacks = (h: Hand) => h.seter.map((s) => s.stack)
const hull = (...hender: (string | null)[]) => hender.map((h) => (h ? kortene(h) : null))

describe('blinds og hvem som begynner', () => {
  it('tre spillere: small og big blind til venstre for knappen, så første etter big blind', () => {
    const h = ny([100, 100, 100])
    expect(blindSeter(h.seter, 0)).toEqual({ sb: 1, bb: 2 })
    expect(stacks(h)).toEqual([100, 99, 98])
    expect(h.tur).toBe(0)
    expect(lovligeValg(h)).toEqual({ fold: true, check: false, call: 2, bet: null, raise: { min: 4, max: 100 } })
  })
  it('heads-up: knappen er small blind og handler først før flop, sist etter', () => {
    let h = ny([100, 100])
    expect(stacks(h)).toEqual([99, 98])
    expect(h.tur).toBe(0)
    h = spill(h, 'call')
    expect(h.tur).toBe(1) // big blind får valget
    expect(lovligeValg(h)).toMatchObject({ check: true, raise: { min: 4, max: 100 } })
    h = spill(h, 'check')
    expect(h.fase).toBe('flop')
    expect(h.tur).toBe(1)
    expect(lovligeValg(h)).toMatchObject({ check: true, bet: { min: 2, max: 98 }, raise: null })
  })
  it('seter uten chips hoppes over', () => {
    const h = ny([100, 0, 100, 100])
    expect(blindSeter(h.seter, 0)).toEqual({ sb: 2, bb: 3 })
    expect(h.tur).toBe(0)
    expect(h.seter[1]).toMatchObject({ iHand: false, kort: [] })
  })
  it('kort big blind legger det den har, men det som må calles er hele big blind', () => {
    const h = ny([100, 100, 1])
    expect(stacks(h)).toEqual([100, 99, 0])
    expect(h.hoyeste).toBe(2)
    expect(lovligeValg(h)?.call).toBe(2)
  })
  it('avviser ugyldig oppsett', () => {
    expect(() => ny([100])).toThrow()
    expect(() => ny([100, 100, 100, 100, 100, 100, 100])).toThrow()
    expect(() => ny([100, 0])).toThrow()
    expect(() => ny([0, 100, 100])).toThrow() // knappen uten chips
    expect(() => ny([100, 100], { blinds: { small: 2, big: 1 } })).toThrow()
    expect(() => ny([100, 1.5])).toThrow()
  })
})

describe('innsatsrunder', () => {
  it('alle calle og checke seg gjennom til showdown', () => {
    let h = ny([100, 100, 100])
    h = spill(h, 'call', 'call', 'check')
    expect([h.fase, h.board.length, h.tur]).toEqual(['flop', 3, 1])
    h = spill(h, 'check', 'check', 'check')
    expect([h.fase, h.board.length]).toEqual(['turn', 4])
    h = spill(h, 'check', 'check', 'check')
    expect([h.fase, h.board.length]).toEqual(['river', 5])
    h = spill(h, 'check', 'check', 'check')
    expect(h.fase).toBe('ferdig')
    expect(h.tur).toBeNull()
    expect(h.resultat?.showdown).toBe(true)
    expect(stacks(h).reduce((a, b) => a + b)).toBe(300)
  })
  it('etter flop begynner første spiller som fortsatt er med, til venstre for knappen', () => {
    let h = ny([100, 100, 100, 100])
    h = spill(h, 'call', 'call', 'fold', 'check')
    expect(h.fase).toBe('flop')
    expect(h.tur).toBe(2)
  })
  it('en bet må calles av alle før runden er over', () => {
    let h = spill(ny([100, 100, 100]), 'call', 'call', 'check', 'check', 'bet 10')
    expect(h.tur).toBe(0)
    h = spill(h, 'call')
    expect(h.tur).toBe(1) // sb checket, må svare på bet
    expect(lovligeValg(h)).toMatchObject({ check: false, call: 10 })
    h = spill(h, 'call')
    expect(h.fase).toBe('turn')
  })
  it('minste raise er minst like stor som forrige økning', () => {
    let h = spill(ny([200, 200, 200]), 'raise 6') // økning 4
    expect(lovligeValg(h)?.raise).toEqual({ min: 10, max: 200 })
    h = spill(h, 'raise 16') // økning 10
    expect(lovligeValg(h)?.raise).toEqual({ min: 26, max: 200 })
  })
  it('kort all-in åpner ikke runden igjen for dem som har handlet', () => {
    let h = spill(ny([100, 100, 15]), 'raise 10', 'call') // økning 8
    expect(h.tur).toBe(2)
    h = spill(h, 'raise 15') // all-in, økning 5 < 8
    expect(h.tur).toBe(0)
    expect(lovligeValg(h)).toMatchObject({ call: 5, raise: null })
    h = spill(h, 'call')
    expect(lovligeValg(h)).toMatchObject({ call: 5, raise: null })
    h = spill(h, 'call')
    expect(h.fase).toBe('flop')
  })
  it('full all-in raise åpner runden igjen', () => {
    const h = spill(ny([100, 100, 20]), 'raise 10', 'call', 'raise 20') // økning 10 ≥ 8
    expect(lovligeValg(h)).toMatchObject({ call: 10, raise: { min: 30, max: 100 } })
  })
  it('ingen kan raise når alle andre er all-in eller har foldet', () => {
    const h = spill(ny([30, 100, 100]), 'raise 30', 'fold')
    expect(h.tur).toBe(2)
    expect(lovligeValg(h)).toEqual({ fold: true, check: false, call: 28, bet: null, raise: null })
  })
  it('kan ikke raise når stacken ikke rekker mer enn et call', () => {
    const h = spill(ny([100, 100, 30]), 'fold', 'raise 30')
    expect(lovligeValg(h)).toMatchObject({ call: 28, raise: null })
  })
})

describe('slutten av hånden', () => {
  it('alle folder: den siste vinner uten showdown, og bet ingen callet går tilbake', () => {
    const h = spill(ny([100, 100, 100]), 'raise 6', 'fold', 'fold')
    expect(h.fase).toBe('ferdig')
    expect(h.resultat?.showdown).toBe(false)
    expect(stacks(h)).toEqual([103, 99, 98])
    expect(h.resultat?.netto).toEqual([3, -1, -2])
    expect(h.logg).toContainEqual({ type: 'retur', sete: 0, belop: 4 })
    expect(h.logg.some((x) => x.type === 'vis')).toBe(false)
  })
  it('sidepotter: kort stack vinner hovedpotten, neste vinner sidepotten', () => {
    let h = ny([100, 300, 500], { rigg: { hullkort: hull('Ac Ad', 'Kc Kd', 'Qc Qd'), board: kortene('2h 7s 9h Js 3d') } })
    h = spill(h, 'raise 100', 'raise 300', 'call')
    expect(h.fase).toBe('ferdig')
    expect(h.board).toHaveLength(5)
    expect(h.resultat?.potter.map((p) => [p.belop, p.deltakere, p.vinnere])).toEqual([
      [300, [0, 1, 2], [0]],
      [400, [1, 2], [1]],
    ])
    expect(stacks(h)).toEqual([300, 400, 200])
    expect(h.resultat?.netto).toEqual([200, 100, -300])
  })
  it('stor all-in som ingen caller, går tilbake før pottene lages', () => {
    let h = ny([100, 300, 500], { rigg: { hullkort: hull('Ac Ad', 'Kc Kd', 'Qc Qd'), board: kortene('2h 7s 9h Js 3d') } })
    h = spill(h, 'raise 100', 'raise 300', 'fold')
    expect(h.logg).toContainEqual({ type: 'retur', sete: 1, belop: 200 })
    expect(h.resultat?.potter).toHaveLength(1)
    expect(h.resultat?.potter[0]).toMatchObject({ belop: 202, deltakere: [0, 1], vinnere: [0] })
    expect(stacks(h)).toEqual([202, 200, 498])
  })
  it('delt pott: chipen som blir til overs, går til første vinner til venstre for knappen', () => {
    let h = ny([100, 100, 100], { rigg: { board: kortene('As Ks Qs Js Ts') } })
    h = spill(h, 'call', 'fold', 'check', 'check', 'check', 'check', 'check', 'check', 'check')
    expect(h.resultat?.potter[0]).toMatchObject({ belop: 5, vinnere: [2, 0], andeler: [3, 2] })
    expect(stacks(h)).toEqual([100, 99, 101])
  })
  it('heads-up med kort big blind: knappen må calle, resten går tilbake, og kortene deles ut', () => {
    let h = ny([100, 1])
    expect(h.tur).toBe(0)
    expect(lovligeValg(h)).toEqual({ fold: true, check: false, call: 1, bet: null, raise: null })
    h = spill(h, 'call')
    expect(h.fase).toBe('ferdig')
    expect(h.board).toHaveLength(5)
    expect(h.logg).toContainEqual({ type: 'retur', sete: 0, belop: 1 })
    expect(stacks(h).reduce((a, b) => a + b)).toBe(101)
  })
  it('alle all-in fra blinds: hånden spilles ferdig med en gang', () => {
    const h = ny([1, 2])
    expect(h.fase).toBe('ferdig')
    expect(h.board).toHaveLength(5)
    expect(h.resultat?.showdown).toBe(true)
  })
})

describe('ulovlige handlinger', () => {
  const h = ny([100, 100, 100])
  it.each<[string, Handling | null, number?]>([
    ['ikke din tur', { type: 'call' }, 1],
    ['check mot bet', { type: 'check' }],
    ['bet når det må være raise', { type: 'bet', til: 10 }],
    ['raise under minste', { type: 'raise', til: 3 }],
    ['raise over stacken', { type: 'raise', til: 101 }],
    ['raise med desimaler', { type: 'raise', til: 4.5 }],
    ['ukjent handling', null],
  ])('%s', (_, handling, sete = 0) => {
    expect(() => utfor(h, sete, handling ?? ({ type: 'juks' } as unknown as Handling))).toThrow()
  })
  it('ingenting etter at hånden er ferdig', () => {
    const ferdig = spill(h, 'fold', 'fold')
    expect(() => utfor(ferdig, 2, { type: 'check' })).toThrow()
  })
  it('utfor endrer ikke den gamle hånden', () => {
    const for_ = JSON.stringify(h)
    spill(h, 'raise 10', 'call')
    expect(JSON.stringify(h)).toBe(for_)
  })
})

describe('kort og frø', () => {
  it('samme frø gir samme kort, ulikt frø gir andre', () => {
    const kort = (fro: number) => ny([100, 100, 100], { fro }).seter.map((s) => s.kort)
    expect(kort(5)).toEqual(kort(5))
    expect(kort(5)).not.toEqual(kort(6))
  })
  it('ingen kort deles ut to ganger', () => {
    const h = spill(ny([100, 100, 100, 100, 100, 100]), 'call', 'call', 'call', 'call', 'call', 'check')
    const alle = [...h.seter.flatMap((s) => s.kort), ...h.board, ...h.brent, ...h.kortstokk]
    expect(h.brent).toHaveLength(1)
    expect(alle).toHaveLength(52)
    expect(new Set(alle).size).toBe(52)
  })
  it('riggede kort brukes og kan ikke brukes to ganger', () => {
    const h = ny([100, 100], { rigg: { hullkort: hull(null, 'Ah Kh') } })
    expect(h.seter[1].kort).toEqual(kortene('Ah Kh'))
    expect(() => ny([100, 100], { rigg: { hullkort: hull('Ah Kh'), board: kortene('Ah 2c 3c') } })).toThrow()
  })
})

describe('nesteKnapp', () => {
  it('neste spiller med chips', () => {
    expect(nesteKnapp([100, 0, 50, 0], 0)).toBe(2)
    expect(nesteKnapp([100, 0, 50, 0], 2)).toBe(0)
    expect(nesteKnapp([0, 0, 0], 1)).toBe(-1)
  })
})
