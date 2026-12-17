import type { Syn } from '../motor/syn'
import type { Handling } from '../motor/tilstand'
import { heltall, type Tilfeldig } from '../motor/tilfeldig'

// Tilfeldig bot: velger blant de lovlige handlingene, med vekt på det som gir mest å teste
// (all-in, små og store raise). Brukes til å teste motoren, og som den aller svakeste boten.
export function tilfeldigBot(t: Tilfeldig) {
  return (syn: Syn): Handling => {
    const v = syn.lovlige
    if (!v) throw new Error('Ikke denne spillerens tur')
    const okning = v.bet ? ('bet' as const) : v.raise ? ('raise' as const) : null
    const spenn = v.bet ?? v.raise
    const r = t()
    if (r < 0.12) return { type: 'fold' }
    if (r < 0.62 || !okning || !spenn) return v.check ? { type: 'check' } : v.call !== null ? { type: 'call' } : { type: 'fold' }
    if (r < 0.72) return { type: okning, til: spenn.max } // all-in
    if (r < 0.86) return { type: okning, til: spenn.min }
    return { type: okning, til: spenn.min + heltall(t, spenn.max - spenn.min + 1) }
  }
}
