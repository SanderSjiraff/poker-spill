import { useCallback, useState } from 'react'

// Innstillinger fra menyen (⚙), husket i nettleseren.
export type Tempo = 'rask' | 'normal' | 'rolig'
export type Innstillinger = { tempo: Tempo; autoNeste: boolean; lyd: boolean }

const LAGRET = 'pokerbord.innstillinger'
export const STANDARD: Innstillinger = { tempo: 'normal', autoNeste: false, lyd: false }

export const TEMPO: { tempo: Tempo; navn: string; faktor: number }[] = [
  { tempo: 'rask', navn: 'Rask', faktor: 0.45 },
  { tempo: 'normal', navn: 'Normal', faktor: 1 },
  { tempo: 'rolig', navn: 'Rolig', faktor: 1.7 },
]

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
    }
  } catch {
    return STANDARD
  }
}

export function useInnstillinger(): [Innstillinger, (endring: Partial<Innstillinger>) => void] {
  const [inn, setInn] = useState(les)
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
