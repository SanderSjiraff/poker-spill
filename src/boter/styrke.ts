import { handtype, verdi } from '../motor/handverdi'
import { farge, rang, type Kort } from '../motor/kort'

// Enkle mål på håndstyrke for botene (PRODUCT.md §6).

// Chen-formelen: poeng for to starthender, fra −1 (7-2 offsuit) til 20 (A-A).
export function chen(kort: readonly Kort[]): number {
  const [a, b] = [rang(kort[0]), rang(kort[1])].sort((x, y) => y - x)
  const poeng = (r: number) => (r === 14 ? 10 : r === 13 ? 8 : r === 12 ? 7 : r === 11 ? 6 : r / 2)
  if (a === b) return Math.max(5, Math.ceil(poeng(a) * 2))
  let p = poeng(a)
  if (farge(kort[0]) === farge(kort[1])) p += 2
  const gap = a - b - 1
  p -= gap === 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5
  if (gap <= 1 && a < 12) p += 1
  return Math.ceil(p)
}

// Handtypen boardet har alene (0 = ingenting, 1 = par, 2 = to par, 3 = tre like …).
function boardType(board: readonly Kort[]): number {
  if (board.length >= 5) return handtype(verdi(board))
  const antall = new Map<number, number>()
  for (const k of board) antall.set(rang(k), (antall.get(rang(k)) ?? 0) + 1)
  const n = [...antall.values()].sort((a, b) => b - a)
  if (n[0] === 4) return 7
  if (n[0] === 3) return 3
  if (n[0] === 2) return n[1] === 2 ? 2 : 1
  return 0
}

// Hvor mye hullkortene hjelper etter flop: 0 = ingenting (eller bare det boardet har),
// 1 = ett par, 2 = to par, 3 = tre like eller bedre.
export function treff(mine: readonly Kort[], board: readonly Kort[]): 0 | 1 | 2 | 3 {
  if (board.length < 3) return 0
  const type = handtype(verdi([...mine, ...board]))
  const paBoard = boardType(board)
  if (type <= paBoard) return 0
  if (type >= 3) return 3
  if (type === 2 && paBoard === 1) return 1 // par på boardet + ett eget par = egentlig ett par
  return type as 1 | 2
}
