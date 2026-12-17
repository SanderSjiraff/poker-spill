import { describe, expect, it } from 'vitest'
import { BOTER, lagBot } from '../boter'
import { lettBot } from '../boter/lett'
import { tilfeldigBot } from '../boter/tilfeldig'
import { synFor } from './syn'
import {
  CASH,
  NIVAER,
  TURNERING,
  avsluttOkt,
  blindsFor,
  handle,
  henderIgjenPaNiva,
  kanStarteHand,
  kjopInn,
  PERSONLIGHETER,
  nyOkt,
  resultatCash,
  startHand,
  type BotType,
  type Okt,
} from './okt'
import { medFro } from './tilfeldig'

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

// Spill hånden ferdig: sete 0 folder (eller checker), resten checker/caller.
function spillFerdig(okt: Okt, valg: (okt: Okt) => 'fold' | 'call' = () => 'fold'): Okt {
  while (okt.hand && okt.hand.fase !== 'ferdig') {
    const tur = okt.hand.tur!
    const v = synFor(okt.hand, tur).lovlige!
    const onske = tur === 0 ? valg(okt) : 'call'
    okt = handle(okt, tur, v.check ? { type: 'check' } : onske === 'call' && v.call !== null ? { type: 'call' } : { type: 'fold' })
  }
  return okt
}

describe('ny økt', () => {
  it('cash: deg + motstandere med 200 hver og blinds 1/2', () => {
    const o = nyOkt({ form: 'cash', navn: ' Sander ', antallBoter: 3, fro: 1 })
    expect(o.deltakere.map((d) => [d.navn, d.bot, d.stack, d.innkjop])).toEqual([
      ['Sander', null, 200, 200],
      ['Ada', 'lett', 200, 200],
      ['Bjørn', 'lett', 200, 200],
      ['Cleo', 'lett', 200, 200],
    ])
    expect(blindsFor(o, 1)).toEqual(CASH.blinds)
  })
  it('tomt navn blir «Du»', () => {
    expect(nyOkt({ form: 'cash', navn: '  ', antallBoter: 1, fro: 1 }).deltakere[0].navn).toBe('Du')
  })
  it('1–5 motstandere', () => {
    expect(() => nyOkt({ form: 'cash', navn: 'x', antallBoter: 0, fro: 1 })).toThrow()
    expect(() => nyOkt({ form: 'cash', navn: 'x', antallBoter: 6, fro: 1 })).toThrow()
  })
})

describe('turnering', () => {
  const o = nyOkt({ form: 'turnering', navn: 'Du', antallBoter: 2, fro: 1 })
  it('blinds øker hver 10. hånd og stopper på siste nivå', () => {
    expect(blindsFor(o, 1)).toEqual({ small: 10, big: 20 })
    expect(blindsFor(o, 10)).toEqual({ small: 10, big: 20 })
    expect(blindsFor(o, 11)).toEqual({ small: 15, big: 30 })
    expect(blindsFor(o, 21)).toEqual({ small: 25, big: 50 })
    expect(blindsFor(o, 10_000)).toEqual(NIVAER[NIVAER.length - 1])
  })
  it('hender igjen på nivået, medregnet den som spilles', () => {
    expect(henderIgjenPaNiva({ ...o, handNr: 1 })).toBe(10)
    expect(henderIgjenPaNiva({ ...o, handNr: 10 })).toBe(1)
    expect(henderIgjenPaNiva({ ...o, handNr: 11 })).toBe(10)
    expect(henderIgjenPaNiva({ ...o, handNr: 10_000 })).toBeNull()
    expect(henderIgjenPaNiva(nyOkt({ form: 'cash', navn: 'x', antallBoter: 1, fro: 1 }))).toBeNull()
  })
  it('knappen flytter seg én plass per hånd', () => {
    let okt = startHand(o)
    const forste = okt.knapp
    okt = startHand(spillFerdig(okt))
    expect(okt.knapp).toBe((forste + 1) % 3)
  })
  it('går tom → ute med plassering; siste igjen vinner', () => {
    const okt: Okt = {
      ...o,
      deltakere: o.deltakere.map((d, i) => ({ ...d, stack: [1500, 10, 1500][i] })),
      knapp: 0,
      handNr: 0,
    }
    // Sete 1 er small blind med 10 og må gå all-in. Spill til noen er ute.
    let n = startHand(okt)
    n = spillFerdig(n, () => 'call')
    const ute = n.deltakere.filter((d) => d.ute)
    if (ute.length) expect(ute[0].plass).toBe(3)
    expect(sum(n.deltakere.map((d) => d.stack))).toBe(3010)
  })
  it('flere ute i samme hånd: den som startet med mest, får best plass', () => {
    const okt: Okt = {
      ...o,
      deltakere: [
        { ...o.deltakere[0], stack: 5000 },
        { ...o.deltakere[1], stack: 40 },
        { ...o.deltakere[2], stack: 60 },
      ],
      knapp: 0,
    }
    // Riggingen er tilfeldig, så let etter et frø der sete 0 slår begge.
    for (let fro = 1; fro < 500; fro++) {
      let n = startHand({ ...okt, fro })
      while (n.hand!.fase !== 'ferdig') {
        const tur = n.hand!.tur!
        const v = synFor(n.hand!, tur).lovlige!
        n = handle(n, tur, v.raise ? { type: 'raise', til: v.raise.max } : v.call !== null ? { type: 'call' } : { type: 'check' })
      }
      if (n.deltakere[1].ute && n.deltakere[2].ute) {
        expect(n.deltakere.map((d) => d.plass)).toEqual([1, 3, 2])
        expect(n.ferdig).toBe(true)
        expect(kanStarteHand(n)).toBe(false)
        return
      }
    }
    throw new Error('Fant ikke et frø der begge gikk ut')
  })
})

describe('cash', () => {
  const o = nyOkt({ form: 'cash', navn: 'Du', antallBoter: 1, fro: 3 })
  it('bot som går tom, kjøper inn igjen av seg selv', () => {
    const okt: Okt = { ...o, deltakere: [{ ...o.deltakere[0], stack: 400 }, { ...o.deltakere[1], stack: 2 }] }
    let n = startHand(okt)
    while (n.hand!.fase !== 'ferdig') {
      const tur = n.hand!.tur!
      const v = synFor(n.hand!, tur).lovlige!
      n = handle(n, tur, v.call !== null ? { type: 'call' } : { type: 'check' })
    }
    const bot = n.deltakere[1]
    if (n.hand!.seter[1].stack === 0) expect([bot.stack, bot.innkjop]).toEqual([200, 400])
    else expect(bot.innkjop).toBe(200)
  })
  it('du kjøper inn igjen selv, og resultatet trekker fra alle innkjøp', () => {
    const tom: Okt = { ...o, deltakere: [{ ...o.deltakere[0], stack: 0 }, { ...o.deltakere[1], stack: 600 }] }
    expect(kanStarteHand(tom)).toBe(false)
    const igjen = kjopInn(tom)
    expect([igjen.deltakere[0].stack, igjen.deltakere[0].innkjop]).toEqual([200, 400])
    expect(resultatCash(igjen)).toBe(-200)
    expect(kanStarteHand(igjen)).toBe(true)
    expect(() => kjopInn(igjen)).toThrow() // har chips
  })
  it('kan bare reise seg mellom hender', () => {
    const n = startHand(o)
    expect(() => avsluttOkt(n)).toThrow()
    expect(avsluttOkt(spillFerdig(n)).ferdig).toBe(true)
  })
})

describe('hele økter med boter', () => {
  it('200 turneringer med lette og tilfeldige boter blir ferdige, og chips stemmer', () => {
    const t = medFro(99)
    for (let i = 0; i < 200; i++) {
      const antallBoter = 1 + (i % 5)
      let okt = nyOkt({ form: 'turnering', navn: 'Du', antallBoter, fro: i })
      const boter = okt.deltakere.map((_, j) => (j === 0 ? tilfeldigBot(t) : lettBot(t)))
      const total = (antallBoter + 1) * TURNERING.start
      let hender = 0
      while (!okt.ferdig) {
        okt = startHand(okt)
        while (okt.hand!.fase !== 'ferdig') {
          const tur = okt.hand!.tur!
          okt = handle(okt, tur, boter[tur](synFor(okt.hand!, tur)) as never)
        }
        expect(sum(okt.deltakere.map((d) => d.stack))).toBe(total)
        expect(++hender).toBeLessThan(2000)
      }
      const plasser = okt.deltakere.map((d) => d.plass).sort((a, b) => a! - b!)
      expect(plasser).toEqual(okt.deltakere.map((_, j) => j + 1))
    }
  }, 60_000)
  it('cash med lette boter: summen av stacker er summen av innkjøp', () => {
    const t = medFro(5)
    let okt = nyOkt({ form: 'cash', navn: 'Du', antallBoter: 5, fro: 5 })
    const bot = lettBot(t)
    for (let h = 0; h < 500; h++) {
      if (okt.deltakere[0].stack === 0) okt = kjopInn(okt)
      okt = startHand(okt)
      while (okt.hand!.fase !== 'ferdig') {
        const tur = okt.hand!.tur!
        okt = handle(okt, tur, bot(synFor(okt.hand!, tur)) as never)
      }
      expect(sum(okt.deltakere.map((d) => d.stack))).toBe(sum(okt.deltakere.map((d) => d.innkjop)))
    }
  })
})

describe('nivå', () => {
  it('Lett og Middels: alle motstanderne er like', () => {
    expect(nyOkt({ form: 'cash', navn: 'x', antallBoter: 3, fro: 1 }).deltakere.map((d) => d.bot)).toEqual([null, 'lett', 'lett', 'lett'])
    const m = nyOkt({ form: 'cash', navn: 'x', antallBoter: 2, fro: 1, niva: 'middels' })
    expect(m.niva).toBe('middels')
    expect(m.deltakere.map((d) => d.bot)).toEqual([null, 'middels', 'middels'])
  })
  it('Blandet: ulike personligheter, samme frø gir samme bord', () => {
    const typer = (fro: number) => nyOkt({ form: 'cash', navn: 'x', antallBoter: 5, fro, niva: 'blandet' }).deltakere.slice(1).map((d) => d.bot)
    expect([...typer(1)].sort()).toEqual([...PERSONLIGHETER].sort())
    expect(typer(1)).toEqual(typer(1))
    const ulike = new Set(Array.from({ length: 20 }, (_, i) => typer(i).join()))
    expect(ulike.size).toBeGreaterThan(1)
  })
  it('alle bottypene spiller bare lovlige trekk (40 turneringer)', () => {
    const typer = Object.keys(BOTER) as BotType[]
    for (let i = 0; i < 40; i++) {
      let okt = nyOkt({ form: 'turnering', navn: 'x', antallBoter: 5, fro: 500 + i })
      const t = medFro(i)
      const boter = okt.deltakere.map((_, j) => lagBot(typer[(i + j) % typer.length], t))
      while (!okt.ferdig) {
        okt = startHand(okt)
        while (okt.hand!.fase !== 'ferdig') {
          const tur = okt.hand!.tur!
          okt = handle(okt, tur, boter[tur](synFor(okt.hand!, tur)) as never) // kaster ved ulovlig trekk
        }
      }
    }
  }, 60_000)
})
