import { describe, expect, it } from 'vitest'
import { sammenlign, simulerCash, simulerTurnering } from './sim'

describe('simulator', () => {
  it('samme frø gir samme svar, og chips forsvinner ikke', () => {
    const a = simulerCash(['middels', 'lett', 'galningen'], 100, 3)
    expect(simulerCash(['middels', 'lett', 'galningen'], 100, 3)).toEqual(a)
    expect(a.bb100.reduce((x, y) => x + y, 0)).toBeCloseTo(0, 6)
  })
  it('turnering: alle får en plass', () => {
    const svar = simulerTurnering(['haien', 'klippen', 'lett', 'synestasjonen'], 4)
    expect([...svar.plass].sort()).toEqual([1, 2, 3, 4])
  })
  // Steg 4 er ferdig når Middels slår Lett (PRODUCT.md §8).
  it('Middels slår Lett, både i cash og turnering', () => {
    const s = sammenlign('middels', 'lett', { cashOkter: 4, henderPerOkt: 600, turneringer: 12, fro: 11 })
    expect(s.cash.bb100[0]).toBeGreaterThan(20)
    expect(s.turnering.snittplass[0]).toBeLessThan(s.turnering.snittplass[1])
  }, 120_000)
})
