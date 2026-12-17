import { describe, expect, it } from 'vitest'
import { delPott, fraVenstreForKnapp, ikkeCallet, lagPotter } from './potter'

describe('ikkeCallet', () => {
  it('det over nest høyeste går tilbake', () => {
    expect(ikkeCallet([60, 2, 1])).toEqual({ sete: 0, belop: 58 })
    expect(ikkeCallet([100, 1, 500])).toEqual({ sete: 2, belop: 400 })
  })
  it('ingenting tilbake når noen har matchet', () => {
    expect(ikkeCallet([10, 10, 3])).toBeNull()
    expect(ikkeCallet([0, 0])).toBeNull()
  })
})

describe('lagPotter', () => {
  const T = true
  const F = false
  it('én pott når alle har satset likt', () => {
    expect(lagPotter([10, 10, 10], [T, T, T], [F, F, F])).toEqual([{ belop: 30, deltakere: [0, 1, 2] }])
  })
  it('én pott underveis selv om beløpene er ulike, så lenge ingen er all-in', () => {
    expect(lagPotter([10, 1, 2], [T, T, T], [F, F, F])).toEqual([{ belop: 13, deltakere: [0, 1, 2] }])
  })
  it('hovedpott og sidepott ved all-in', () => {
    const potter = [
      { belop: 300, deltakere: [0, 1, 2] },
      { belop: 400, deltakere: [1, 2] },
    ]
    expect(lagPotter([100, 300, 300], [T, T, T], [T, F, F])).toEqual(potter)
    expect(lagPotter([100, 300, 300], [T, T, T], [T, T, T])).toEqual(potter)
  })
  it('all-in underveis: den korte kan bare vinne opp til sitt eget beløp', () => {
    // Sete 0 er all-in for 30, sete 1 har raiset til 80, sete 2 har ikke svart ennå.
    expect(lagPotter([30, 80, 2], [T, T, T], [T, F, F])).toEqual([
      { belop: 62, deltakere: [0, 1, 2] },
      { belop: 50, deltakere: [1, 2] },
    ])
  })
  it('tre ulike all-in gir tre potter', () => {
    expect(lagPotter([50, 100, 200, 200], [T, T, T, T], [T, T, F, F])).toEqual([
      { belop: 200, deltakere: [0, 1, 2, 3] },
      { belop: 150, deltakere: [1, 2, 3] },
      { belop: 200, deltakere: [2, 3] },
    ])
  })
  it('chips fra dem som har foldet, er med, men de kan ikke vinne', () => {
    expect(lagPotter([20, 50, 100, 100], [F, T, T, T], [F, T, F, F])).toEqual([
      { belop: 170, deltakere: [1, 2, 3] },
      { belop: 100, deltakere: [2, 3] },
    ])
  })
  it('summen av pottene er alltid det som er satset', () => {
    const bidrag = [7, 0, 33, 33, 12, 50]
    const potter = lagPotter(bidrag, [T, F, T, F, T, T], [T, F, F, F, T, F])
    expect(potter.reduce((s, p) => s + p.belop, 0)).toBe(135)
  })
})

describe('delPott', () => {
  it('deler likt', () => {
    expect(delPott(100, [2, 0])).toEqual([50, 50])
  })
  it('overskudd går én og én fra første vinner', () => {
    expect(delPott(5, [2, 0])).toEqual([3, 2])
    expect(delPott(11, [1, 2, 3])).toEqual([4, 4, 3])
  })
})

describe('fraVenstreForKnapp', () => {
  it('starter til venstre for knappen og går rundt', () => {
    expect(fraVenstreForKnapp(4, 1)).toEqual([2, 3, 0, 1])
    expect(fraVenstreForKnapp(3, 2)).toEqual([0, 1, 2])
  })
})
