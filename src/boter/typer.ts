import type { Syn } from '../motor/syn'
import type { Handling } from '../motor/tilstand'

// En bot får bare det spilleren ser (PRODUCT.md §6), og svarer med en handling.
// Motoren sjekker svaret; er det ugyldig, gjør den som står i reserveHandling().
export type Bot = (syn: Syn) => Handling | Promise<Handling>

// Når en bot svarer ugyldig eller for sent: check hvis lov, ellers fold.
export function reserveHandling(syn: Syn): Handling {
  return syn.lovlige?.check ? { type: 'check' } : { type: 'fold' }
}
