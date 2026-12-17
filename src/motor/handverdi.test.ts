import { describe, expect, it } from 'vitest'
import { beskriv, beste, besteFem, handnavn, handtype, verdi } from './handverdi'
import { kortene, nyKortstokk, stokk } from './kort'
import { medFro } from './tilfeldig'

const v = (tekst: string) => verdi(kortene(tekst))
const navn = (tekst: string) => handnavn(v(tekst))

describe('handtyper', () => {
  it.each([
    ['As Ks Qs Js Ts', 'Straight flush'],
    ['5d 4d 3d 2d Ad', 'Straight flush'],
    ['9c 9d 9h 9s 2c', 'Four of a kind'],
    ['Kc Kd Kh 5s 5c', 'Full house'],
    ['Ah 9h 7h 4h 2h', 'Flush'],
    ['Tc 9d 8h 7s 6c', 'Straight'],
    ['Ac 2d 3h 4s 5c', 'Straight'],
    ['7c 7d 7h Ks 2c', 'Three of a kind'],
    ['Jc Jd 4h 4s Ac', 'Two pair'],
    ['Qc Qd 8h 5s 2c', 'Pair'],
    ['Ac Jd 8h 5s 2c', 'High card'],
  ])('%s er %s', (hand, type) => {
    expect(navn(hand)).toBe(type)
  })
  it('Q-K-A-2-3 er ikke straight', () => {
    expect(navn('Qc Kd Ah 2s 3c')).toBe('High card')
  })
})

describe('sammenligning', () => {
  it('handtypene står i riktig rekkefølge', () => {
    const stigende = [
      'Ac Jd 8h 5s 2c',
      'Qc Qd 8h 5s 2c',
      'Jc Jd 4h 4s Ac',
      '7c 7d 7h Ks 2c',
      'Tc 9d 8h 7s 6c',
      'Ah 9h 7h 4h 2h',
      'Kc Kd Kh 5s 5c',
      '9c 9d 9h 9s 2c',
      'As Ks Qs Js Ts',
    ].map(v)
    for (let i = 1; i < stigende.length; i++) expect(stigende[i]).toBeGreaterThan(stigende[i - 1])
  })
  it('hjul (A-5) er laveste straight', () => {
    expect(v('Ac 2d 3h 4s 5c')).toBeLessThan(v('2c 3d 4h 5s 6c'))
    expect(v('Tc Jd Qh Ks Ac')).toBeGreaterThan(v('9c Td Jh Qs Kc'))
    expect(v('5d 4d 3d 2d Ad')).toBeLessThan(v('6d 5d 4d 3d 2d'))
  })
  it('sidekort avgjør', () => {
    expect(v('Qc Qd Ah 5s 2c')).toBeGreaterThan(v('Qh Qs Kh 5c 2d'))
    expect(v('Qc Qd Ah 5s 3c')).toBeGreaterThan(v('Qh Qs Ad 5c 2d'))
    expect(v('Jc Jd 4h 4s Ac')).toBeGreaterThan(v('Jh Js 4c 4d Kc'))
    expect(v('9c 9d 9h 9s Ac')).toBeGreaterThan(v('9c 9d 9h 9s Kc'))
  })
  it('høyeste trippel i hus avgjør før paret', () => {
    expect(v('Kc Kd Kh 2s 2c')).toBeGreaterThan(v('Qc Qd Qh As Ac'))
  })
  it('flush sammenlignes kort for kort', () => {
    expect(v('Ah Kh 7h 4h 3h')).toBeGreaterThan(v('Ad Kd 7d 4d 2d'))
  })
  it('helt like hender i ulike farger er like gode', () => {
    expect(v('Ac Kd 8h 5s 2c')).toBe(v('Ad Kh 8s 5c 2d'))
  })
  it('farge betyr ingenting ellers', () => {
    expect(v('Tc 9d 8h 7s 6c')).toBe(v('Th 9s 8c 7d 6h'))
  })
})

describe('7 kort', () => {
  it('finner beste hånd blant 7', () => {
    expect(beskriv(v('As Ks 2d 2c 2h Qs Js'))).toBe('Three of a kind, Twos')
    expect(v('As Ks 2d 2c 2h Qs Js')).toBe(v('2d 2c 2h As Ks'))
    expect(navn('As Ks 7d 2c 9h Qs Js')).toBe('High card')
    expect(navn('As Ks 7s 2c 9h Qs Js')).toBe('Flush')
    expect(navn('As Ks Ts 2c 9h Qs Js')).toBe('Straight flush')
  })
  it('to trippeler blir hus med den laveste som par', () => {
    expect(beskriv(v('Kc Kd Kh 5s 5c 5d 2h'))).toBe('Full house, Kings full of Fives')
  })
  it('trippel og to par: høyeste par brukes', () => {
    expect(beskriv(v('5c 5d 5h Ks Kc 2d 2h'))).toBe('Full house, Fives full of Kings')
  })
  it('tre par: det tredje paret kan være sidekort', () => {
    expect(v('Jc Jd 4h 4s Ac Ad 2c')).toBe(v('Ac Ad Jc Jd 4h'))
    expect(beskriv(v('Jc Jd 4h 4s Kc Kd 2c'))).toBe('Two pair, Kings and Jacks')
    expect(v('Jc Jd 4h 4s Kc Kd 2c')).toBe(v('Kc Kd Jc Jd 4h'))
  })
  it('fire like med trippel ved siden av', () => {
    expect(v('9c 9d 9h 9s Ac Ad Ah')).toBe(v('9c 9d 9h 9s Ac'))
  })
  it('straight og flush samtidig, men ikke straight flush: flush vinner', () => {
    expect(navn('6h 7h 8c 9h Th 2h 3d')).toBe('Flush')
  })
  it('lang straight: høyeste fem brukes', () => {
    expect(beskriv(v('4c 5d 6h 7s 8c 9d Th'))).toBe('Straight, Ten high')
  })
  it('hjul og høyere straight: høyeste brukes', () => {
    expect(beskriv(v('Ac 2d 3h 4s 5c 6d Kh'))).toBe('Straight, Six high')
  })
  it('avviser færre enn 5 og flere enn 7 kort', () => {
    expect(() => v('As Ks Qs Js')).toThrow()
    expect(() => v('As Ks Qs Js Ts 9s 8s 7s')).toThrow()
  })
  it('er alltid lik den beste av de 21 femkortshendene (10 000 tilfeldige)', () => {
    const t = medFro(7)
    for (let i = 0; i < 10_000; i++) {
      const sju = stokk(nyKortstokk(), t).slice(0, 7)
      let maks = 0
      for (let a = 0; a < 7; a++)
        for (let b = a + 1; b < 7; b++) maks = Math.max(maks, verdi(sju.filter((_, j) => j !== a && j !== b)))
      expect(verdi(sju)).toBe(maks)
    }
  })
})

describe('alle 2 598 960 femkortshender', () => {
  it('gir de kjente antallene per handtype og 7462 ulike verdier', () => {
    const perType = new Array(9).fill(0)
    const ulike = new Set<number>()
    const hand = [0, 0, 0, 0, 0]
    for (hand[0] = 0; hand[0] < 48; hand[0]++)
      for (hand[1] = hand[0] + 1; hand[1] < 49; hand[1]++)
        for (hand[2] = hand[1] + 1; hand[2] < 50; hand[2]++)
          for (hand[3] = hand[2] + 1; hand[3] < 51; hand[3]++)
            for (hand[4] = hand[3] + 1; hand[4] < 52; hand[4]++) {
              const x = verdi(hand)
              perType[handtype(x)]++
              ulike.add(x)
            }
    expect(perType).toEqual([1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40])
    expect(ulike.size).toBe(7462)
  })
})

describe('beste', () => {
  it('finner vinneren og delt pott', () => {
    expect(beste([v('Ac Kd 8h 5s 2c'), v('Qc Qd 8h 5s 2c')])).toEqual([1])
    expect(beste([v('Tc 9d 8h 7s 6c'), v('2c 2d 8c 5d 3c'), v('Th 9s 8c 7d 6h')])).toEqual([0, 2])
  })
})

describe('beskriv', () => {
  it.each([
    ['As Ks Qs Js Ts', 'Royal flush'],
    ['5d 4d 3d 2d Ad', 'Straight flush, Five high'],
    ['6c 6d 6h 6s 2c', 'Four of a kind, Sixes'],
    ['Kc Kd Kh 5s 5c', 'Full house, Kings full of Fives'],
    ['Ah 9h 7h 4h 2h', 'Flush, Ace high'],
    ['Ac 2d 3h 4s 5c', 'Straight, Five high'],
    ['7c 7d 7h Ks 2c', 'Three of a kind, Sevens'],
    ['Jc Jd 4h 4s Ac', 'Two pair, Jacks and Fours'],
    ['Qc Qd 8h 5s 2c', 'Pair of Queens'],
    ['Ac Jd 8h 5s 2c', 'High card, Ace'],
  ])('%s → %s', (hand, tekst) => {
    expect(beskriv(v(hand))).toBe(tekst)
  })
})

describe('besteFem', () => {
  const sortert = (k: number[]) => [...k].sort((a, b) => a - b)
  it.each([
    ['As Ks Qs Js Ts 2d 3c', 'As Ks Qs Js Ts'],
    ['Kh Kd 5c 5s 5h 2d 9c', 'Kh Kd 5c 5s 5h'],
    ['7h 2d 9c Jc Qd Ks 3h', 'Ks Qd Jc 9c 7h'],
  ])('%s → %s', (alle, fem) => {
    expect(sortert(besteFem(kortene(alle)))).toEqual(sortert(kortene(fem)))
  })
  it('samme verdi som alle kortene, for 2000 tilfeldige 7-korts hender', () => {
    const t = medFro(42)
    for (let i = 0; i < 2000; i++) {
      const sju = stokk(nyKortstokk(), t).slice(0, 7)
      const fem = besteFem(sju)
      expect(fem).toHaveLength(5)
      expect(verdi(fem)).toBe(verdi(sju))
    }
  })
})
