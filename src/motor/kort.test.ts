import { describe, expect, it } from 'vitest'
import { farge, fraTekst, kortene, lagKort, nyKortstokk, rang, stokk, tilTekst } from './kort'
import { heltall, medFro } from './tilfeldig'

describe('kort', () => {
  it('alle 52 kort går fram og tilbake som tekst', () => {
    const tekster = nyKortstokk().map(tilTekst)
    expect(new Set(tekster).size).toBe(52)
    for (const k of nyKortstokk()) expect(fraTekst(tilTekst(k))).toBe(k)
  })
  it('rang og farge', () => {
    const as = fraTekst('As')
    expect([rang(as), farge(as)]).toEqual([14, 3])
    expect(lagKort(14, 3)).toBe(as)
    expect(tilTekst(lagKort(10, 1))).toBe('Td')
    expect(rang(fraTekst('2c'))).toBe(2)
  })
  it('godtar små og store bokstaver', () => {
    expect(fraTekst('aS')).toBe(fraTekst('As'))
  })
  it('avviser ugyldige kort', () => {
    for (const t of ['', 'A', 'Asx', '1s', 'Ax', '10s']) expect(() => fraTekst(t)).toThrow()
    expect(() => lagKort(15, 0)).toThrow()
    expect(() => lagKort(2, 4)).toThrow()
  })
  it('kortene() leser flere og avviser samme kort to ganger', () => {
    expect(kortene(' As  Kd 7h ').map(tilTekst)).toEqual(['As', 'Kd', '7h'])
    expect(() => kortene('As As')).toThrow()
  })
})

describe('tilfeldig', () => {
  it('samme frø gir samme rekke, i [0, 1)', () => {
    const a = medFro(42)
    const b = medFro(42)
    for (let i = 0; i < 1000; i++) {
      const x = a()
      expect(x).toBe(b())
      expect(x >= 0 && x < 1).toBe(true)
    }
  })
  it('ulike frø gir ulike rekker', () => {
    expect(medFro(1)()).not.toBe(medFro(2)())
  })
  it('heltall holder seg innenfor', () => {
    const t = medFro(7)
    for (let i = 0; i < 1000; i++) {
      const n = heltall(t, 6)
      expect(Number.isInteger(n) && n >= 0 && n < 6).toBe(true)
    }
  })
})

describe('stokk', () => {
  it('gir alle 52 kort og endrer ikke originalen', () => {
    const stokken = nyKortstokk()
    const stokket = stokk(stokken, medFro(1))
    expect([...stokket].sort((a, b) => a - b)).toEqual(stokken)
    expect(stokken).toEqual(nyKortstokk())
    expect(stokket).not.toEqual(stokken)
  })
  it('samme frø gir samme rekkefølge', () => {
    expect(stokk(nyKortstokk(), medFro(99))).toEqual(stokk(nyKortstokk(), medFro(99)))
    expect(stokk(nyKortstokk(), medFro(99))).not.toEqual(stokk(nyKortstokk(), medFro(100)))
  })
  it('hvert kort havner omtrent like ofte øverst (kjikvadrat)', () => {
    const t = medFro(2026)
    const runder = 52_000
    const teller = new Array(52).fill(0)
    for (let i = 0; i < runder; i++) teller[stokk(nyKortstokk(), t)[0]]++
    const forventet = runder / 52
    const kji = teller.reduce((s, n) => s + (n - forventet) ** 2 / forventet, 0)
    // 51 frihetsgrader: over 90 skjer med sannsynlighet under 0,1 % for en jevn fordeling.
    expect(kji).toBeLessThan(90)
  })
})
