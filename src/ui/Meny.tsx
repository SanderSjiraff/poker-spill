import { useEffect, useRef, useState } from 'react'
import { TEMA, TEMPO, type Innstillinger, type Tema } from './innstillinger'

// Menyen øverst til høyre: til hovedmenyen (spillet tas vare på), handloggen, tempo,
// automatisk neste hånd, lyd, tema, og avslutt spillet.
export function Meny({
  inn,
  endre,
  onMeny,
  onAvslutt,
  logg,
}: {
  inn: Innstillinger
  endre: (e: Partial<Innstillinger>) => void
  onMeny: () => void
  onAvslutt: () => void
  logg: { nr: number; linjer: string[] }
}) {
  const [apen, setApen] = useState(false)
  const [sikker, setSikker] = useState(false)
  const boks = useRef<HTMLDivElement>(null)

  // Lukk ved klikk utenfor eller Escape.
  useEffect(() => {
    if (!apen) return
    const klikk = (e: PointerEvent) => {
      if (!boks.current?.contains(e.target as Node)) setApen(false)
    }
    const tast = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setApen(false)
    }
    document.addEventListener('pointerdown', klikk)
    document.addEventListener('keydown', tast)
    return () => {
      document.removeEventListener('pointerdown', klikk)
      document.removeEventListener('keydown', tast)
    }
  }, [apen])

  return (
    <div className="meny" ref={boks}>
      <button
        className="meny-knapp"
        aria-expanded={apen}
        onClick={() => {
          setApen((a) => !a)
          setSikker(false)
        }}
      >
        <span aria-hidden>☰</span> Meny
      </button>
      {apen && (
        <div className="meny-panel" role="dialog" aria-label="Meny">
          <button className="knapp hoved" onClick={onMeny}>
            Til hovedmenyen
          </button>
          <p className="demp">Spillet tas vare på, så du kan fortsette der du var.</p>
          <details className="logg">
            <summary>Hand history · hånd {logg.nr}</summary>
            <ol>
              {logg.linjer.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ol>
          </details>
          <div className="meny-rad">
            <span>Tempo</span>
            <div className="segmenter smal">
              {TEMPO.map((t) => (
                <button key={t.tempo} className={inn.tempo === t.tempo ? 'valgt' : ''} aria-pressed={inn.tempo === t.tempo} onClick={() => endre({ tempo: t.tempo })}>
                  {t.navn}
                </button>
              ))}
            </div>
          </div>
          <label className="bryter">
            <span>Neste hånd automatisk</span>
            <input type="checkbox" checked={inn.autoNeste} onChange={(e) => endre({ autoNeste: e.target.checked })} />
          </label>
          <label className="bryter">
            <span>Lyd</span>
            <input type="checkbox" checked={inn.lyd} onChange={(e) => endre({ lyd: e.target.checked })} />
          </label>
          <TemaValg tema={inn.tema} endre={(tema) => endre({ tema })} />
          <button className={`knapp ${sikker ? 'fare' : ''}`} onClick={() => (sikker ? onAvslutt() : setSikker(true))}>
            {sikker ? 'Ja, avslutt spillet' : 'Avslutt spillet'}
          </button>
        </div>
      )}
    </div>
  )
}

// Auto (følger telefonen/PC-en), Lys eller Mørk. Brukes i menyen og på startskjermen.
export function TemaValg({ tema, endre }: { tema: Tema; endre: (t: Tema) => void }) {
  return (
    <div className="meny-rad">
      <span>Tema</span>
      <div className="segmenter smal">
        {TEMA.map((t) => (
          <button key={t.tema} className={tema === t.tema ? 'valgt' : ''} aria-pressed={tema === t.tema} onClick={() => endre(t.tema)}>
            {t.navn}
          </button>
        ))}
      </div>
    </div>
  )
}
