import { describe, expect, it } from 'vitest'
import { kortene } from '../motor/kort'
import { nyHand, utfor } from '../motor/regler'
import { synFor } from '../motor/syn'
import { medFro } from '../motor/tilfeldig'
import { INNSTILLINGER, middelsBot } from './middels'
import { vinnersjanse, vinnersjanseFoerFlop } from './vinnersjanse'

describe('vinnersjanse', () => {
  it('kjente sjanser mot én tilfeldig hånd før flop (±2 prosentpoeng)', () => {
    expect(Math.abs(vinnersjanse(kortene('As Ad'), [], 1, 20_000, medFro(1)) - 0.852)).toBeLessThan(0.02)
    expect(Math.abs(vinnersjanse(kortene('7h 2d'), [], 1, 20_000, medFro(2)) - 0.346)).toBeLessThan(0.02)
  })
  it('flere motstandere gir lavere sjanse', () => {
    const en = vinnersjanseFoerFlop(kortene('Ah Kh'), 1)
    const to = vinnersjanseFoerFlop(kortene('Ah Kh'), 2)
    expect(to).toBeLessThan(en)
  })
  it('royal flush vinner alltid; boardet som spiller gir delt pott', () => {
    expect(vinnersjanse(kortene('As Ks'), kortene('Qs Js Ts'), 3, 300, medFro(3))).toBe(1)
    expect(vinnersjanse(kortene('2c 3d'), kortene('As Ks Qs Js Ts'), 1, 300, medFro(4))).toBe(0.5)
  })
  it('husker svaret før flop, uavhengig av farge', () => {
    expect(vinnersjanseFoerFlop(kortene('Ah Kh'), 1)).toBe(vinnersjanseFoerFlop(kortene('Ad Kd'), 1))
  })
  it('ingen motstandere → 1', () => {
    expect(vinnersjanse(kortene('7h 2d'), [], 0, 10, medFro(5))).toBe(1)
  })
})

describe('middelsBot', () => {
  // Tre spillere, knapp på sete 2: sete 0 small blind, 1 big blind, 2 begynner.
  const hand = (mine: string, handlinger: string[] = [], board?: string) => {
    let h = nyHand({
      spillere: [
        { navn: 'A', stack: 1000 },
        { navn: 'B', stack: 1000 },
        { navn: 'C', stack: 1000 },
      ],
      knapp: 2,
      blinds: { small: 5, big: 10 },
      fro: 1,
      rigg: { hullkort: [kortene(mine), null, null], board: board ? kortene(board) : undefined },
    })
    for (const s of handlinger) {
      const [type, til] = s.split(' ')
      h = utfor(h, h.tur!, (til ? { type, til: Number(til) } : { type }) as never)
    }
    return h
  }
  it('raiser eller caller ess, folder aldri', () => {
    const bot = middelsBot(medFro(1))
    const svar = Array.from({ length: 100 }, () => bot(synFor(hand('As Ad', ['raise 30']), 0)).type)
    expect(svar).not.toContain('fold')
    expect(svar.filter((s) => s === 'raise').length).toBeGreaterThan(30)
  })
  it('folder 7-2 mot en stor raise', () => {
    const bot = middelsBot(medFro(2))
    for (let i = 0; i < 50; i++) expect(bot(synFor(hand('7h 2d', ['raise 100']), 0)).type).toBe('fold')
  })
  it('better nøttene etter flop, og checker søppel som regel', () => {
    const bot = middelsBot(medFro(3))
    // Preflop: sete 2 caller, sete 0 caller, sete 1 checker. Etter flop begynner sete 0.
    const etterFlop = (mine: string, board: string) => synFor(hand(mine, ['call', 'call', 'check'], board), 0)
    const sterk = Array.from({ length: 100 }, () => bot(etterFlop('As Ks', 'Qs Js Ts 2d 3c')).type)
    expect(sterk.filter((s) => s === 'bet').length).toBeGreaterThan(40)
    const svak = Array.from({ length: 100 }, () => bot(etterFlop('7h 2d', 'As Ks 9c 4d 3c')).type)
    expect(svak.filter((s) => s === 'check').length).toBeGreaterThan(80)
  })
  it('løse personligheter caller mer enn stramme', () => {
    const syn = synFor(hand('Kh 9d', ['raise 40']), 0)
    const caller = (inn: (typeof INNSTILLINGER)[keyof typeof INNSTILLINGER], fro: number) => {
      const bot = middelsBot(medFro(fro), inn)
      return Array.from({ length: 200 }, () => bot(syn).type).filter((s) => s !== 'fold').length
    }
    expect(caller(INNSTILLINGER.synestasjonen, 4)).toBeGreaterThan(caller(INNSTILLINGER.klippen, 5))
  })
})
