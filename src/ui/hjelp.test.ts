import { describe, expect, it } from 'vitest'
import { fraTekst, kortene } from '../motor/kort'
import { nyHand, utfor } from '../motor/regler'
import { synFor } from '../motor/syn'
import type { Hand, Handling } from '../motor/tilstand'
import { bobler, erRod, forslag, innsatsPerRunde, handlingEtikett, kortTekst, loggLinjer, minHand, resultatLinjer, steg, vinnerKort, vinnere } from './hjelp'

const ny = (stacks = [100, 100, 100], rigg?: Parameters<typeof nyHand>[0]['rigg']) =>
  nyHand({
    spillere: stacks.map((stack, i) => ({ navn: ['Du', 'Ada', 'Bjørn'][i], stack })),
    knapp: 0,
    blinds: { small: 1, big: 2 },
    fro: 1,
    rigg,
  })
function spill(hand: Hand, ...steg: string[]): Hand {
  for (const s of steg) {
    const [type, tall] = s.split(' ')
    hand = utfor(hand, hand.tur!, (tall ? { type, til: Number(tall) } : { type }) as Handling)
  }
  return hand
}

describe('kort', () => {
  it('tier skrives 10, farger som symboler', () => {
    expect(kortTekst(fraTekst('Td'))).toBe('10♦')
    expect(kortTekst(fraTekst('As'))).toBe('A♠')
    expect([erRod(fraTekst('Ah')), erRod(fraTekst('Ad')), erRod(fraTekst('Ac'))]).toEqual([true, true, false])
  })
})

describe('handlingEtikett', () => {
  it.each([
    [{ handling: 'fold', til: 0, belop: 0, allIn: false }, 'Fold'],
    [{ handling: 'check', til: 0, belop: 0, allIn: false }, 'Check'],
    [{ handling: 'call', til: 20, belop: 18, allIn: false }, 'Call 18'],
    [{ handling: 'bet', til: 40, belop: 40, allIn: false }, 'Bet 40'],
    [{ handling: 'raise', til: 60, belop: 58, allIn: false }, 'Raise to 60'],
    [{ handling: 'raise', til: 100, belop: 98, allIn: true }, 'All-in 100'],
  ] as const)('%o → %s', (h, tekst) => {
    expect(handlingEtikett(h)).toBe(tekst)
  })
})

describe('bobler', () => {
  it('siste handling per sete, tømt når nye kort kommer', () => {
    let h = spill(ny(), 'raise 6', 'call')
    expect(bobler(synFor(h, 0)).map((b) => b && [b.tekst, b.type])).toEqual([['Raise to 6', 'bet'], ['Call 5', 'call'], null])
    h = spill(h, 'call')
    expect(bobler(synFor(h, 0))).toEqual([null, null, null])
  })
  it('all-in får egen type, og ny handling får nytt nr', () => {
    const h = spill(ny(), 'raise 100')
    const b = bobler(synFor(h, 1))[0]!
    expect(b.type).toBe('allin')
    expect(bobler(synFor(spill(h, 'fold'), 1))[0]!.nr).toBe(b.nr)
  })
})

describe('innsatsPerRunde', () => {
  it('blinds og handlinger per runde, retur trukket fra', () => {
    // Knapp 0: Ada small 1, Bjørn big 2. Du raiser til 6, Ada caller, Bjørn caller. Flop: Ada better 10, resten folder.
    const h = spill(ny(), 'raise 6', 'call', 'call', 'bet 10', 'fold', 'fold')
    expect(innsatsPerRunde(synFor(h, 0))).toEqual([
      [6, 6, 6],
      [0, 0, 0], // Adas bet på 10 ble ikke callet og kom tilbake
    ])
  })
})

describe('vinnerKort', () => {
  it('vinnerens beste fem ved showdown', () => {
    const h = spill(
      ny([100, 100, 100], { hullkort: [kortene('Ac Ad'), kortene('Kc Kd'), null], board: kortene('2h 7s 9h Js 3d') }),
      'raise 100', 'call', 'fold',
    )
    expect([...vinnerKort(synFor(h, 0))!].sort((a, b) => a - b)).toEqual(kortene('Ac Ad 7s 9h Js').sort((a, b) => a - b))
  })
  it('ingen showdown → null', () => {
    expect(vinnerKort(synFor(spill(ny(), 'fold', 'fold'), 0))).toBeNull()
  })
})

describe('logg og resultat', () => {
  it('beskriver hånden fra blinds til vinner', () => {
    const h = spill(
      ny([100, 100, 100], { hullkort: [kortene('Ac Ad'), kortene('Kc Kd'), null], board: kortene('2h 7s 9h Js 3d') }),
      'raise 100', 'call', 'fold',
    )
    const syn = synFor(h, 0)
    expect(loggLinjer(syn)).toEqual([
      'Ada: Small blind 1',
      'Bjørn: Big blind 2',
      'Du: All-in 100',
      'Ada: All-in 100',
      'Bjørn: Fold',
      'Flop: 2♥ 7♠ 9♥',
      'Turn: J♠',
      'River: 3♦',
      'Du viser A♣ A♦ – Pair of Aces',
      'Ada viser K♣ K♦ – Pair of Kings',
      'Du vinner 202 med Pair of Aces',
    ])
    expect(resultatLinjer(syn)).toEqual(['Du vinner 202 med Pair of Aces'])
    expect(vinnere(syn)).toEqual(new Set([0]))
  })
  it('delt pott og vinner uten showdown', () => {
    const delt = spill(ny([100, 100, 100], { board: kortene('As Ks Qs Js Ts') }), 'call', 'fold', ...Array(7).fill('check'))
    expect(resultatLinjer(synFor(delt, 0))).toEqual(['Bjørn og Du deler 5 med Royal flush'])
    const fold = spill(ny(), 'raise 6', 'fold', 'fold')
    expect(resultatLinjer(synFor(fold, 1))).toEqual(['Du vinner 5'])
  })
})

describe('forslag', () => {
  it('før flop: min, halv pot, tre kvart pot, pot og all-in', () => {
    // Pot 3, call 2 → pot etter call 5. ½ pot: 2 + 3 = 5 (avrundet), ¾ pot: 2 + 4 = 6, pot: 2 + 5 = 7.
    expect(forslag(synFor(ny(), 0))).toEqual([
      { navn: 'Min', til: 4 },
      { navn: '½ pot', til: 5 },
      { navn: '¾ pot', til: 6 },
      { navn: 'Pot', til: 7 },
      { navn: 'All-in', til: 100 },
    ])
  })
  it('bet etter flop er andel av potten', () => {
    const h = spill(ny(), 'call', 'call', 'check', 'check', 'check')
    // Pot 6, ingen bet: ½ pot = 3, ¾ pot = 5 (4,5 avrundet), pot = 6. Sete 0 har tur.
    expect(forslag(synFor(h, 0)).map((f) => f.til)).toEqual([2, 3, 5, 6, 98])
  })
  it('ingen forslag når man ikke kan øke, og ingen like beløp', () => {
    expect(forslag(synFor(ny(), 1))).toEqual([]) // ikke din tur
    const kort = ny([5, 100, 100])
    expect(forslag(synFor(kort, 0))).toEqual([{ navn: 'Min', til: 4 }, { navn: '½ pot', til: 5 }])
  })
})

describe('minHand', () => {
  it('navngir starthånden før flop', () => {
    expect(minHand(kortene('As Ah'), [])).toBe('Pocket Aces')
    expect(minHand(kortene('Kd As'), [])).toBe('Ace-King offsuit')
    expect(minHand(kortene('7h 8h'), [])).toBe('Eight-Seven suited')
  })
  it('bruker beste hånd med boardet etter flop', () => {
    expect(minHand(kortene('As Kd'), kortene('Ac 7h 2s'))).toBe('Pair of Aces')
    expect(minHand(kortene('6s 6d'), kortene('6c Kh Kd 2s'))).toBe('Full house, Sixes full of Kings')
  })
  it('ingenting uten hullkort', () => {
    expect(minHand([], [])).toBeNull()
  })
})

describe('steg', () => {
  const spenn = { min: 30, max: 175 }
  it('hopper til neste hele big blind', () => {
    expect(steg(30, 1, 20, spenn)).toBe(40)
    expect(steg(40, 1, 20, spenn)).toBe(60)
    expect(steg(60, -1, 20, spenn)).toBe(40)
    expect(steg(45, -1, 20, spenn)).toBe(40)
  })
  it('holder seg innenfor min og max', () => {
    expect(steg(40, -1, 20, spenn)).toBe(30)
    expect(steg(170, 1, 20, spenn)).toBe(175)
  })
})
