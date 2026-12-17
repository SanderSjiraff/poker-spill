import { useState } from 'react'
import { TemaValg } from './Meny'
import { useInnstillinger } from './innstillinger'
import { CASH, MAKS_BOTER, TURNERING, type Niva, type Okt, type Spillform } from '../motor/okt'

export type Valg = { form: Spillform; navn: string; antallBoter: number; niva: Niva }

const LAGRET = 'pokerbord.oppsett'
function les(): Valg | null {
  try {
    const v = JSON.parse(localStorage.getItem(LAGRET) ?? 'null') as Valg | null
    if (v && (v.form === 'cash' || v.form === 'turnering') && v.antallBoter >= 1 && v.antallBoter <= MAKS_BOTER)
      return { ...v, niva: NIVAER.some((n) => n.niva === v.niva) ? v.niva : 'middels' }
  } catch {
    // Ugyldig eller ingen lagring: bruk standard.
  }
  return null
}

const FORMER: { form: Spillform; tittel: string; tekst: string }[] = [
  {
    form: 'turnering',
    tittel: 'Turnering',
    tekst: `Alle starter med ${TURNERING.start}. Blinds øker hver ${TURNERING.henderPerNiva}. hånd. Sist igjen vinner.`,
  },
  {
    form: 'cash',
    tittel: 'Cash game',
    tekst: `Faste blinds ${CASH.blinds.small}/${CASH.blinds.big}. Start med ${CASH.start}, kjøp inn igjen om du går tom.`,
  },
]

const NIVAER: { niva: Niva; tittel: string; tekst: string }[] = [
  { niva: 'lett', tittel: 'Lett', tekst: 'Caller mye og bløffer nesten aldri. Fint for å lære.' },
  { niva: 'middels', tittel: 'Middels', tekst: 'Regner på vinnersjansen og pot odds. Better for verdi.' },
  {
    niva: 'blandet',
    tittel: 'Blandet',
    tekst: 'Hver motstander har sin stil: Klippen, Haien, Synestasjonen, Galningen og Middels.',
  },
]

// Hovedmenyen. «pagar» er spillet du gikk fra, om det ikke er ferdig: da kan du fortsette det.
export function Oppsett({ onStart, pagar, onFortsett }: { onStart: (v: Valg) => void; pagar: Okt | null; onFortsett: () => void }) {
  const [inn, endreInn] = useInnstillinger()
  const [valg, setValg] = useState<Valg>(() => les() ?? { form: 'turnering', navn: '', antallBoter: 3, niva: 'middels' })
  const sett = (endring: Partial<Valg>) => setValg((v) => ({ ...v, ...endring }))

  return (
    <main className="side oppsett">
      <div>
        <h1>Pokerbord</h1>
        <p className="demp">Texas Hold'em mot datamotstandere. Bare lekepenger.</p>
      </div>

      {pagar && (
        <div className="pagar">
          <div>
            <b>Spill pågår</b>
            <p className="demp">
              {pagar.form === 'cash' ? 'Cash game' : 'Turnering'} · hånd {pagar.handNr} · {pagar.deltakere[0].stack} chips
            </p>
          </div>
          <button className="knapp hoved" onClick={onFortsett} autoFocus>
            Fortsett spillet
          </button>
        </div>
      )}

      <label className="felt">
        <span>Navnet ditt</span>
        <input value={valg.navn} placeholder="Du" maxLength={16} onChange={(e) => sett({ navn: e.target.value })} />
      </label>

      <fieldset className="felt">
        <legend>Spillform</legend>
        <div className="valgkort">
          {FORMER.map((f) => (
            <button key={f.form} className={valg.form === f.form ? 'valgt' : ''} onClick={() => sett({ form: f.form })} aria-pressed={valg.form === f.form}>
              <b>{f.tittel}</b>
              <span>{f.tekst}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="felt">
        <legend>Motstandere</legend>
        <div className="segmenter">
          {Array.from({ length: MAKS_BOTER }, (_, i) => i + 1).map((n) => (
            <button key={n} className={valg.antallBoter === n ? 'valgt' : ''} onClick={() => sett({ antallBoter: n })} aria-pressed={valg.antallBoter === n}>
              {n}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="felt">
        <legend>Nivå</legend>
        <div className="valgkort">
          {NIVAER.map((n) => (
            <button key={n.niva} className={valg.niva === n.niva ? 'valgt' : ''} onClick={() => sett({ niva: n.niva })} aria-pressed={valg.niva === n.niva}>
              <b>{n.tittel}</b>
              <span>{n.tekst}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <button
        className="knapp hoved stor"
        onClick={() => {
          try {
            localStorage.setItem(LAGRET, JSON.stringify(valg))
          } catch {
            // Lagring er ikke nødvendig for å spille.
          }
          onStart(valg)
        }}
      >
        {pagar ? 'Start nytt spill' : 'Start'}
      </button>

      <TemaValg tema={inn.tema} endre={(tema) => endreInn({ tema })} />
    </main>
  )
}
