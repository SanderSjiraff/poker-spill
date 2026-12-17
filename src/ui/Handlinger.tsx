import { useState } from 'react'
import type { Syn } from '../motor/syn'
import type { Handling } from '../motor/tilstand'
import { forslag, steg } from './hjelp'

// Knappene når det er din tur: én rad med Fold · Check/Call · Raise. «Raise …» åpner et panel
// med hurtigvalg, −/+ og glidebryter, og du bekrefter med «Raise to X». Panelet er lukket ellers,
// så bordet får plassen. Gi komponenten ny key for hvert nytt valg, så beløp og panel nullstilles.
export function Handlinger({ syn, onHandling }: { syn: Syn; onHandling: (h: Handling) => void }) {
  const v = syn.lovlige!
  const spenn = v.bet ?? v.raise
  const type = v.bet ? 'bet' : 'raise'
  const [til, setTil] = useState(spenn?.min ?? 0)
  const [apen, setApen] = useState(false)
  const stack = syn.spillere[syn.sete].stack
  const tekst = (b: number) => (spenn && b === spenn.max ? `All-in ${b}` : type === 'bet' ? `Bet ${b}` : `Raise to ${b}`)
  const kanVelge = spenn !== null && spenn !== undefined && spenn.min < spenn.max
  const ok = () => onHandling({ type, til })

  if (apen && spenn)
    return (
      <div className="handlinger apen">
        <div className="forslag">
          {forslag(syn).map((f) => (
            <button key={f.navn} className={til === f.til ? 'valgt' : ''} onClick={() => setTil(f.til)}>
              {f.navn}
            </button>
          ))}
        </div>
        <div className="belop">
          <button onClick={() => setTil(steg(til, -1, syn.blinds.big, spenn))} disabled={til <= spenn.min} aria-label={`Mindre (−${syn.blinds.big})`}>
            −
          </button>
          <input
            type="range"
            min={spenn.min}
            max={spenn.max}
            step={1}
            value={til}
            onChange={(e) => setTil(Number(e.target.value))}
            aria-label="Beløp"
          />
          <button onClick={() => setTil(steg(til, 1, syn.blinds.big, spenn))} disabled={til >= spenn.max} aria-label={`Mer (+${syn.blinds.big})`}>
            +
          </button>
        </div>
        <div className="knapper">
          <button className="knapp avbryt" onClick={() => setApen(false)}>
            Avbryt
          </button>
          <button className="knapp hoved" onClick={ok} autoFocus>
            {tekst(til)}
          </button>
        </div>
      </div>
    )

  return (
    <div className="handlinger">
      <div className="knapper">
        {!v.check && (
          <button className="knapp fold" onClick={() => onHandling({ type: 'fold' })}>
            Fold
          </button>
        )}
        {v.check ? (
          <button className="knapp" onClick={() => onHandling({ type: 'check' })}>
            Check
          </button>
        ) : (
          <button className="knapp" onClick={() => onHandling({ type: 'call' })}>
            {v.call! >= stack ? `All-in ${v.call}` : `Call ${v.call}`}
          </button>
        )}
        {spenn &&
          (kanVelge ? (
            <button className="knapp hoved" onClick={() => setApen(true)} aria-expanded={false}>
              {type === 'bet' ? 'Bet' : 'Raise'} …
            </button>
          ) : (
            // Bare ett mulig beløp (som oftest all-in): ingen grunn til å åpne panelet.
            <button className="knapp hoved" onClick={ok}>
              {tekst(spenn.min)}
            </button>
          ))}
      </div>
    </div>
  )
}
