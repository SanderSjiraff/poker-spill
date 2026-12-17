import { lagBot } from '../boter'
import { reserveHandling, type Bot } from '../boter/typer'
import { handle, kanStarteHand, nyOkt, startHand, type BotType, type Okt } from '../motor/okt'
import { synFor } from '../motor/syn'
import { medFro } from '../motor/tilfeldig'

// Simulator (PRODUCT.md §6, §9): boter mot boter, uten skjerm. Alt går med frø, så samme
// oppsett gir samme svar. Brukes av `npm run sim` og av testen som krever at Middels slår Lett.

// En økt der alle setene er boter (sete 0 også).
function botOkt(form: Okt['form'], typer: readonly BotType[], fro: number): Okt {
  if (typer.length < 2) throw new Error('Minst to boter')
  const okt = nyOkt({ form, navn: 'Sete 0', antallBoter: typer.length - 1, fro })
  return { ...okt, deltakere: okt.deltakere.map((d, i) => ({ ...d, bot: typer[i] })) }
}

// Spiller hånden som pågår ferdig.
function spillHand(okt: Okt, boter: Bot[]): Okt {
  while (okt.hand && okt.hand.fase !== 'ferdig') {
    const tur = okt.hand.tur!
    const syn = synFor(okt.hand, tur)
    const svar = boter[tur](syn)
    if (svar instanceof Promise) throw new Error('Simulatoren tar bare boter som svarer med en gang')
    try {
      okt = handle(okt, tur, svar)
    } catch {
      okt = handle(okt, tur, reserveHandling(syn))
    }
  }
  return okt
}

const lagBoter = (typer: readonly BotType[], fro: number) => {
  const t = medFro(fro ^ 0x2545f491)
  return typer.map((b) => lagBot(b, t))
}

export type CashSvar = { hender: number; bb100: number[] } // per sete: vunnet big blinds per 100 hender

// Cash game: alle kjøper inn igjen når de går tomme. Gir resultat per sete.
export function simulerCash(typer: readonly BotType[], hender: number, fro: number): CashSvar {
  let okt = botOkt('cash', typer, fro)
  const boter = lagBoter(typer, fro)
  for (let n = 0; n < hender; n++) okt = spillHand(startHand(okt), boter)
  const big = okt.hand!.blinds.big
  return { hender, bb100: okt.deltakere.map((d) => ((d.stack - d.innkjop) / big / hender) * 100) }
}

export type TurneringSvar = { plass: number[]; hender: number } // per sete: sluttplassering

export function simulerTurnering(typer: readonly BotType[], fro: number): TurneringSvar {
  let okt = botOkt('turnering', typer, fro)
  const boter = lagBoter(typer, fro)
  while (kanStarteHand(okt)) okt = spillHand(startHand(okt), boter)
  return { plass: okt.deltakere.map((d) => d.plass!), hender: okt.handNr }
}

// Sammenligner to bottyper: halve bordet hver. Hver økt spilles to ganger med samme frø (samme
// kort til samme sete), andre gang med typene byttet om. Da jevner kortflaksen seg ut
// («duplikat»), og langt færre hender trengs. Svar per type: cash = bb/100 i snitt,
// turnering = andel av turneringene typen vant og snittplass.
export type Sammenligning = {
  typer: [BotType, BotType]
  cash: { hender: number; bb100: [number, number] }
  turnering: { antall: number; seire: [number, number]; snittplass: [number, number] }
}

export function sammenlign(
  a: BotType,
  b: BotType,
  opp: { seter?: number; cashOkter?: number; henderPerOkt?: number; turneringer?: number; fro?: number } = {},
): Sammenligning {
  const { seter = 6, cashOkter = 4, henderPerOkt = 500, turneringer = 20, fro = 1 } = opp
  if (cashOkter % 2 || turneringer % 2) throw new Error('Antall økter og turneringer må være partall (duplikat)')
  const oppsett = (bytt: boolean) =>
    Array.from({ length: seter }, (_, i) => ((i % 2 === 0) !== bytt ? a : b))

  const bb = [0, 0]
  const seter2 = [0, 0]
  for (let k = 0; k < cashOkter; k++) {
    const typer = oppsett(k % 2 === 1)
    const svar = simulerCash(typer, henderPerOkt, fro + (k >> 1))
    typer.forEach((ty, i) => {
      bb[ty === a ? 0 : 1] += svar.bb100[i]
      seter2[ty === a ? 0 : 1]++
    })
  }

  const seire = [0, 0]
  const plass = [0, 0]
  const antall = [0, 0]
  for (let k = 0; k < turneringer; k++) {
    const typer = oppsett(k % 2 === 1)
    const svar = simulerTurnering(typer, fro + 1000 + (k >> 1))
    typer.forEach((ty, i) => {
      const j = ty === a ? 0 : 1
      plass[j] += svar.plass[i]
      antall[j]++
      if (svar.plass[i] === 1) seire[j]++
    })
  }

  return {
    typer: [a, b],
    cash: { hender: cashOkter * henderPerOkt, bb100: [bb[0] / seter2[0], bb[1] / seter2[1]] },
    turnering: {
      antall: turneringer,
      seire: [seire[0] / turneringer, seire[1] / turneringer],
      snittplass: [plass[0] / antall[0], plass[1] / antall[1]],
    },
  }
}
