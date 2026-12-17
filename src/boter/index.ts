import type { BotType } from '../motor/okt'
import type { Tilfeldig } from '../motor/tilfeldig'
import { lettBot } from './lett'
import { INNSTILLINGER, middelsBot } from './middels'
import type { Bot } from './typer'

// Alle botene, med navnet som vises på skjermen (PRODUCT.md §6).
export const BOTER: Record<BotType, { navn: string; lag: (t: Tilfeldig) => Bot }> = {
  lett: { navn: 'Lett', lag: lettBot },
  middels: { navn: 'Middels', lag: (t) => middelsBot(t, INNSTILLINGER.middels) },
  klippen: { navn: 'Klippen', lag: (t) => middelsBot(t, INNSTILLINGER.klippen) },
  haien: { navn: 'Haien', lag: (t) => middelsBot(t, INNSTILLINGER.haien) },
  synestasjonen: { navn: 'Synestasjonen', lag: (t) => middelsBot(t, INNSTILLINGER.synestasjonen) },
  galningen: { navn: 'Galningen', lag: (t) => middelsBot(t, INNSTILLINGER.galningen) },
}

export const lagBot = (type: BotType, t: Tilfeldig): Bot => BOTER[type].lag(t)
