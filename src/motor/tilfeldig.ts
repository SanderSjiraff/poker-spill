// Tilfeldige tall med frø (PRODUCT.md §3): samme frø gir samme rekke, så hender kan spilles om
// igjen og tester gir samme svar hver gang. Ikke ment for kryptografi, bare for spill.

export type Tilfeldig = () => number // [0, 1)

// mulberry32: liten, rask og god nok fordeling for kortstokking.
export function medFro(fro: number): Tilfeldig {
  let a = fro >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Heltall fra og med 0 til (men ikke med) n.
export function heltall(tilfeldig: Tilfeldig, n: number): number {
  return Math.floor(tilfeldig() * n)
}

// Nytt frø til en ny økt.
export function nyttFro(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]
}
