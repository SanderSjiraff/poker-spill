import { useEffect, useRef, useState } from 'react'
import { TEMPO, type Innstillinger } from './innstillinger'

// Menyen øverst til høyre: til hovedmenyen (spillet tas vare på), tempo, automatisk neste hånd,
// lyd, og avslutt spillet.
export function Meny({
  inn,
  endre,
  onMeny,
  onAvslutt,
}: {
  inn: Innstillinger
  endre: (e: Partial<Innstillinger>) => void
  onMeny: () => void
  onAvslutt: () => void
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
          <button className={`knapp ${sikker ? 'fare' : ''}`} onClick={() => (sikker ? onAvslutt() : setSikker(true))}>
            {sikker ? 'Ja, avslutt spillet' : 'Avslutt spillet'}
          </button>
        </div>
      )}
    </div>
  )
}
