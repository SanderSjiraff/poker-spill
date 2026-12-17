import type { CSSProperties } from 'react'
import { FARGESYMBOL, farge, type Kort } from '../motor/kort'
import { erRod, kortTekst } from './hjelp'

type Storrelse = 'liten' | 'middels' | 'stor'
type Felles = { storrelse?: Storrelse; klasse?: string; stil?: CSSProperties }

// Kort med verdi og farge i hjørnet og stort symbol i midten (små kort: bare verdi over symbol).
// «klasse» brukes til animasjon (utdelt, snu) og utheving (vinnerkort, dempet).
export function KortFlate({ kort, storrelse = 'liten', klasse = '', stil }: Felles & { kort: Kort }) {
  const tekst = kortTekst(kort)
  const symbol = FARGESYMBOL[farge(kort)]
  return (
    <span className={`spillkort ${storrelse}${erRod(kort) ? ' rod' : ''} ${klasse}`} style={stil} aria-label={tekst}>
      <span className="hjorne">
        <span>{tekst.slice(0, -1)}</span>
        <span>{symbol}</span>
      </span>
      <span className="midt" aria-hidden>
        {symbol}
      </span>
    </span>
  )
}

export function KortRygg({ storrelse = 'liten', klasse = '', stil }: Felles) {
  return <span className={`spillkort rygg ${storrelse} ${klasse}`} style={stil} aria-label="Skjult kort" />
}

export function KortPlass({ storrelse = 'middels' }: { storrelse?: Storrelse }) {
  return <span className={`spillkort plass-tom ${storrelse}`} aria-hidden />
}
