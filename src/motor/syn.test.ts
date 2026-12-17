import { describe, expect, it } from 'vitest'
import { kortene } from './kort'
import { nyHand, utfor } from './regler'
import { synFor } from './syn'

const ny = () =>
  nyHand({
    spillere: [
      { navn: 'Du', stack: 100 },
      { navn: 'Bot 1', stack: 100 },
      { navn: 'Bot 2', stack: 100 },
    ],
    knapp: 0,
    blinds: { small: 1, big: 2 },
    fro: 3,
    rigg: { hullkort: [kortene('Ac Ad'), kortene('Kc Kd'), kortene('7h 2s')], board: kortene('2h 5s 9h Js 3d') },
  })

describe('synFor', () => {
  it('viser egne kort, men ikke andres', () => {
    const syn = synFor(ny(), 1)
    expect(syn.mineKort).toEqual(kortene('Kc Kd'))
    expect(syn.spillere.map((s) => s.kort)).toEqual([null, kortene('Kc Kd'), null])
  })
  it('inneholder ikke kortstokken eller setene fra motoren', () => {
    const syn = synFor(ny(), 0)
    expect(syn).not.toHaveProperty('kortstokk')
    expect(syn).not.toHaveProperty('seter')
    for (const s of syn.spillere) expect(Object.keys(s)).not.toContain('start')
  })
  it('board før flop er tomt, selv om kortene ligger klare i stokken', () => {
    expect(synFor(ny(), 0).board).toEqual([])
  })
  it('lovlige valg bare for den som har tur', () => {
    const h = ny()
    expect(synFor(h, 0).lovlige).toMatchObject({ call: 2 })
    expect(synFor(h, 1).lovlige).toBeNull()
  })
  it('kort som vises ved showdown, blir synlige; kort som ble foldet, gjør ikke', () => {
    let h = ny()
    const steg: [number, 'call' | 'check' | 'fold'][] = [
      [0, 'call'], [1, 'call'], [2, 'check'], // preflop
      [1, 'check'], [2, 'fold'], [0, 'check'], // flop
      [1, 'check'], [0, 'check'], // turn
      [1, 'check'], [0, 'check'], // river
    ]
    for (const [sete, type] of steg) h = utfor(h, sete, { type })
    expect(h.fase).toBe('ferdig')
    expect(h.resultat?.showdown).toBe(true)
    const syn = synFor(h, 0)
    expect(syn.spillere.map((s) => s.kort)).toEqual([kortene('Ac Ad'), kortene('Kc Kd'), null])
  })
  it('potter og totalpott mens hånden pågår', () => {
    const h = utfor(ny(), 0, { type: 'raise', til: 10 })
    const syn = synFor(h, 2)
    expect(syn.totalPott).toBe(13)
    expect(syn.potter).toEqual([{ belop: 13, deltakere: [0, 1, 2] }])
  })
  it('å endre synet endrer ikke hånden', () => {
    const h = ny()
    const syn = synFor(h, 0)
    syn.mineKort.push(51)
    syn.spillere[0].stack = 0
    syn.logg.length = 0
    expect(h.seter[0].kort).toHaveLength(2)
    expect(h.seter[0].stack).toBe(100)
    expect(h.logg.length).toBeGreaterThan(0)
  })
})
