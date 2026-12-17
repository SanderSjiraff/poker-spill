import { describe, expect, it } from 'vitest'
import { kortene } from '../motor/kort'
import { nyHand, utfor } from '../motor/regler'
import { synFor } from '../motor/syn'
import { medFro } from '../motor/tilfeldig'
import { lettBot } from './lett'
import { chen, treff } from './styrke'

describe('chen', () => {
  it.each([
    ['As Ad', 20],
    ['Ks Kd', 16],
    ['2s 2d', 5],
    ['9s 9d', 9],
    ['As Ks', 12],
    ['Ah Kd', 10],
    ['Js Ts', 9],
    ['7h 2d', -1],
    ['5s 7s', 6],
  ])('%s → %i', (hand, poeng) => {
    expect(chen(kortene(hand))).toBe(poeng)
  })
})

describe('treff', () => {
  it.each([
    ['Ah Kd', 'Qs 7c 2d', 0],
    ['Ah Kd', 'As 7c 2d', 1],
    ['Ah Kd', '7s 7c 2d', 0], // paret er på boardet
    ['Ah 7d', '7s 7c 2d', 3], // tre like
    ['Ah Kd', 'As Kc 2d', 2],
    ['Ah 2h', 'As Kc Kd', 1], // to par, men ett av dem er boardets
    ['Th 9h', '8h 7c 6d', 3], // straight
    ['2c 3c', 'As Ks Qs Js Ts', 0], // boardet spiller
  ])('%s på %s → %i', (mine, board, svar) => {
    expect(treff(kortene(mine), kortene(board))).toBe(svar)
  })
  it('før flop er det ingen treff', () => {
    expect(treff(kortene('As Ad'), [])).toBe(0)
  })
})

describe('lettBot', () => {
  const hand = (mine: string, ekstra: string[] = []) => {
    let h = nyHand({
      spillere: [
        { navn: 'A', stack: 1000 },
        { navn: 'B', stack: 1000 },
        { navn: 'C', stack: 1000 },
      ],
      knapp: 2,
      blinds: { small: 5, big: 10 },
      fro: 1,
      rigg: { hullkort: [kortene(mine), null, null] },
    })
    // knapp 2: sete 0 er small blind, 1 big blind, 2 begynner.
    for (const s of ekstra) {
      const [type, til] = s.split(' ')
      h = utfor(h, h.tur!, (til ? { type, til: Number(til) } : { type }) as never)
    }
    return h
  }
  it('folder aldri ess før flop, og raiser dem som regel', () => {
    const bot = lettBot(medFro(1))
    const svar = Array.from({ length: 200 }, () => bot(synFor(hand('As Ad', ['call']), 0)).type)
    expect(svar).not.toContain('fold')
    expect(svar.filter((s) => s === 'raise').length).toBeGreaterThan(100)
  })
  it('folder 7-2 mot en stor raise', () => {
    const bot = lettBot(medFro(2))
    for (let i = 0; i < 50; i++) expect(bot(synFor(hand('7h 2d', ['raise 100']), 0)).type).toBe('fold')
  })
  it('caller en billig limp med middels hånd', () => {
    const bot = lettBot(medFro(3))
    expect(bot(synFor(hand('9h 8d', ['call']), 0)).type).toBe('call')
  })
})
