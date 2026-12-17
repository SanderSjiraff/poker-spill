import { verdi } from '../motor/handverdi'
import { farge, nyKortstokk, rang, type Kort } from '../motor/kort'
import { medFro, type Tilfeldig } from '../motor/tilfeldig'

// Vinnersjanse (PRODUCT.md §6, Middels): spill hånden ferdig mange ganger med tilfeldige kort til
// motstanderne og resten av boardet. Uavgjort teller som en andel av potten.
export function vinnersjanse(
  mine: readonly Kort[],
  board: readonly Kort[],
  motstandere: number,
  ganger: number,
  t: Tilfeldig,
): number {
  if (motstandere < 1) return 1
  const kjent = new Set([...mine, ...board])
  const rest = nyKortstokk().filter((k) => !kjent.has(k))
  const mangler = 5 - board.length
  const trekk = 2 * motstandere + mangler
  const helt = [...mine, ...board]
  const fullBoard = [...board]
  let sum = 0

  for (let g = 0; g < ganger; g++) {
    // Delvis Fisher–Yates: de første «trekk» kortene i rest blir tilfeldige.
    for (let i = 0; i < trekk; i++) {
      const j = i + Math.floor(t() * (rest.length - i))
      const k = rest[i]
      rest[i] = rest[j]
      rest[j] = k
    }
    fullBoard.length = board.length
    helt.length = mine.length + board.length
    for (let i = 0; i < mangler; i++) {
      fullBoard.push(rest[2 * motstandere + i])
      helt.push(rest[2 * motstandere + i])
    }
    const min = verdi(helt)
    let best = true
    let like = 0
    for (let m = 0; m < motstandere; m++) {
      const deres = verdi([rest[2 * m], rest[2 * m + 1], ...fullBoard])
      if (deres > min) {
        best = false
        break
      }
      if (deres === min) like++
    }
    if (best) sum += 1 / (like + 1)
  }
  return sum / ganger
}

// Før flop avhenger sjansen bare av rangene, om kortene er i samme farge og antall motstandere.
// Svarene huskes, og hvert regnes med sitt eget frø, så resultatet ikke avhenger av rekkefølgen.
const huskFoerFlop = new Map<string, number>()
export function vinnersjanseFoerFlop(mine: readonly Kort[], motstandere: number): number {
  const [a, b] = [rang(mine[0]), rang(mine[1])].sort((x, y) => y - x)
  const samme = farge(mine[0]) === farge(mine[1])
  const nokkel = `${a}-${b}-${samme ? 's' : 'o'}-${motstandere}`
  let svar = huskFoerFlop.get(nokkel)
  if (svar === undefined) {
    const t = medFro((a * 15 + b) * 31 + (samme ? 7 : 0) + motstandere * 1009)
    svar = vinnersjanse(mine, [], motstandere, 3000, t)
    huskFoerFlop.set(nokkel, svar)
  }
  return svar
}
