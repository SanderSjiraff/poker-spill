import { useCallback, useEffect, useState } from 'react'

// Innstillinger fra menyen, husket i nettleseren.
export type Tempo = 'rask' | 'normal' | 'rolig'
export type Tema = 'auto' | 'lys' | 'mork'
export type Innstillinger = { tempo: Tempo; autoNeste: boolean; lyd: boolean; tema: Tema }

const LAGRET = 'pokerbord.innstillinger'
export const STANDARD: Innstillinger = { tempo: 'normal', autoNeste: false, lyd: false, tema: 'auto' }

export const TEMPO: { tempo: Tempo; navn: string; faktor: number }[] = [
  { tempo: 'rask', navn: 'Rask', faktor: 0.45 },
  { tempo: 'normal', navn: 'Normal', faktor: 1 },
  { tempo: 'rolig', navn: 'Rolig', faktor: 1.7 },
]

export const TEMA: { tema: Tema; navn: string }[] = [
  { tema: 'auto', navn: 'Auto' },
  { tema: 'lys', navn: 'Lys' },
  { tema: 'mork', navn: 'Mørk' },
]

// Setter data-tema="lys"/"mork" på <html>; stilarket bytter farger etter det. Auto følger
// telefonen/PC-en, også hvis den bytter mens du spiller. index.html gjør det samme før første
// tegning, så siden ikke blinker lyst. Gir tilbake en funksjon som slutter å lytte.
export function brukTema(tema: Tema): () => void {
  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  const sett = () => {
    const mork = tema === 'mork' || (tema === 'auto' && mq.matches)
    document.documentElement.dataset.tema = mork ? 'mork' : 'lys'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mork ? '#1a1512' : '#f7f3ee')
  }
  sett()
  if (tema !== 'auto') return () => {}
  mq.addEventListener('change', sett)
  return () => mq.removeEventListener('change', sett)
}

// Tenkepausen til botene: litt menneskelig når du er med, kjapt når du har foldet.
export function pause(tempo: Tempo, duErMed: boolean): number {
  const faktor = TEMPO.find((t) => t.tempo === tempo)?.faktor ?? 1
  return (duErMed ? 650 + Math.random() * 700 : 280) * faktor
}

export const AUTO_NESTE_MS = 3500

function les(): Innstillinger {
  try {
    const v = JSON.parse(localStorage.getItem(LAGRET) ?? 'null') as Partial<Innstillinger> | null
    if (!v) return STANDARD
    return {
      tempo: TEMPO.some((t) => t.tempo === v.tempo) ? v.tempo! : STANDARD.tempo,
      autoNeste: typeof v.autoNeste === 'boolean' ? v.autoNeste : STANDARD.autoNeste,
      lyd: typeof v.lyd === 'boolean' ? v.lyd : STANDARD.lyd,
      tema: TEMA.some((t) => t.tema === v.tema) ? v.tema! : STANDARD.tema,
    }
  } catch {
    return STANDARD
  }
}

export function useInnstillinger(): [Innstillinger, (endring: Partial<Innstillinger>) => void] {
  const [inn, setInn] = useState(les)
  useEffect(() => brukTema(inn.tema), [inn.tema])
  const endre = useCallback((endring: Partial<Innstillinger>) => {
    setInn((v) => {
      const ny = { ...v, ...endring }
      try {
        localStorage.setItem(LAGRET, JSON.stringify(ny))
      } catch {
        // Lagring er ikke nødvendig for å spille.
      }
      return ny
    })
  }, [])
  return [inn, endre]
}
