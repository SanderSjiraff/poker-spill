import { useState } from 'react'
import type { Syn } from '../motor/syn'
import type { Handling } from '../motor/tilstand'
import { forslag, steg } from './hjelp'

// Knappene når det er din tur. Gi komponenten ny key for hvert nytt valg, så beløpet nullstilles.
export function Handlinger({ syn, onHandling }: { syn: Syn; onHandling: (h: Handling) => void }) {
  const v = syn.lovlige!
  const spenn = v.bet ?? v.raise
  const type = v.bet ? 'bet' : 'raise'
  const [til, setTil] = useState(spenn?.min ?? 0)
  const stack = syn.spillere[syn.sete].stack
  const okningTekst = spenn && til === spenn.max ? `All-in ${til}` : type === 'bet' ? `Bet ${til}` : `Raise to ${til}`

  return (
    <div className="handlinger">
      {spenn && spenn.min < spenn.max && (
        <div className="okning">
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
        </div>
      )}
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
        {spenn && (
          <button className="knapp hoved" onClick={() => onHandling({ type, til })}>
            {okningTekst}
          </button>
        )}
      </div>
    </div>
  )
}
