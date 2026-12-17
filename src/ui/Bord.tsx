import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { BOTER, lagBot } from '../boter'
import { reserveHandling, type Bot } from '../boter/typer'
import { handnavn } from '../motor/handverdi'
import type { Kort } from '../motor/kort'
import {
  CASH,
  avsluttOkt,
  blindsFor,
  handle,
  henderIgjenPaNiva,
  kanStarteHand,
  kjopInn,
  niva,
  resultatCash,
  startHand,
  type BotType,
  type Deltaker,
  type Okt,
} from '../motor/okt'
import { synFor, type SpillerSyn, type Syn } from '../motor/syn'
import { medFro } from '../motor/tilfeldig'
import { aktiv, type Handling } from '../motor/tilstand'
import { Handlinger } from './Handlinger'
import { KortFlate, KortPlass, KortRygg } from './Kort'
import { Meny } from './Meny'
import { bobler, innsatsPerRunde, loggLinjer, minHand, resultatLinjer, vinnerKort, vinnere, type Boble } from './hjelp'
import { AUTO_NESTE_MS, pause, useInnstillinger, type Innstillinger } from './innstillinger'
import { spill, type Lyd } from './lyd'

// Bordet (PRODUCT.md §5). Du er alltid sete 0, nederst. Skjermen bruker bare det
// synFor(hand, 0) gir, akkurat som botene, så den kan ikke vise noe du ikke skal se.

type Oppdater = (f: (o: Okt) => Okt) => void
type Punkt = { x: number; y: number } // prosent av bordets bredde og høyde

// Plassene rundt bordet, med klokka fra deg (sete 0 nederst).
const PLASSER: Record<number, string[]> = {
  2: ['bunn', 'topp'],
  3: ['bunn', 'venstre-oppe', 'hoyre-oppe'],
  4: ['bunn', 'venstre', 'topp', 'hoyre'],
  5: ['bunn', 'venstre-nede', 'venstre-oppe', 'hoyre-oppe', 'hoyre-nede'],
  6: ['bunn', 'venstre-nede', 'venstre-oppe', 'topp', 'hoyre-oppe', 'hoyre-nede'],
}
// Setene står ute på kanten av filten, så filten kan være så stor som mulig.
const PUNKT: Record<string, Punkt> = {
  bunn: { x: 50, y: 85 },
  topp: { x: 50, y: 10 },
  venstre: { x: 11, y: 46 },
  hoyre: { x: 89, y: 46 },
  'venstre-oppe': { x: 12, y: 25 },
  'hoyre-oppe': { x: 88, y: 25 },
  'venstre-nede': { x: 12, y: 65 },
  'hoyre-nede': { x: 88, y: 65 },
}
// Der innsatsen ligger som en chips-stabel: inne på filten foran setet, utenfor boardet.
const INNSATS: Record<string, Punkt> = {
  bunn: { x: 50, y: 62 },
  topp: { x: 65, y: 21 }, // til siden, så den ikke havner under boblen
  venstre: { x: 23, y: 59 },
  hoyre: { x: 77, y: 59 },
  'venstre-oppe': { x: 27, y: 30 },
  'hoyre-oppe': { x: 73, y: 30 },
  'venstre-nede': { x: 27, y: 61 },
  'hoyre-nede': { x: 73, y: 61 },
}
const MIDT: Punkt = { x: 50, y: 47 } // potten
// Fargen på avataren til hver bot (sete 1–5).
const FARGER = ['#4f7cac', '#9b5ea8', '#c27c3a', '#3f8f8a', '#b9505e']

// Gjør handlingen; er den ugyldig, gjør reservehandlingen (check eller fold).
function trygg(okt: Okt, sete: number, h: Handling, syn: Syn): Okt {
  try {
    return handle(okt, sete, h)
  } catch (e) {
    console.error('Ugyldig handling fra bot, bruker reserve', h, e)
    return handle(okt, sete, reserveHandling(syn))
  }
}

export function Bord(props: { okt: Okt; oppdater: Oppdater; onMeny: () => void; onNytt: () => void }) {
  const { okt, oppdater, onMeny, onNytt } = props
  const hand = okt.hand!
  const syn = synFor(hand, 0)
  const [inn, endreInn] = useInnstillinger()

  // Én bot per sete for hele økten. Egen tilfeldighet, så botene ikke følger kortstokken.
  const botTyper = okt.deltakere.map((d) => d.bot ?? '').join(',')
  const boter = useMemo<(Bot | null)[]>(() => {
    const t = medFro(okt.fro ^ 0x2545f491)
    return botTyper.split(',').map((b) => (b ? lagBot(b as BotType, t) : null))
  }, [okt.fro, botTyper])

  // Botenes tur: vent litt, spør boten, gjør handlingen.
  const tempo = inn.tempo
  useEffect(() => {
    const tur = hand.tur
    const bot = tur === null ? null : boter[tur]
    if (tur === null || !bot) return
    let avbrutt = false
    const id = setTimeout(async () => {
      const botSyn = synFor(hand, tur)
      let svar: Handling
      try {
        svar = await bot(botSyn)
      } catch {
        svar = reserveHandling(botSyn)
      }
      if (!avbrutt) oppdater((o) => (o.hand === hand ? trygg(o, tur, svar, botSyn) : o))
    }, pause(tempo, aktiv(hand.seter[0])))
    return () => {
      avbrutt = true
      clearTimeout(id)
    }
  }, [hand, boter, oppdater, tempo])

  useLyder(syn, inn.lyd)

  if (okt.ferdig && okt.form === 'cash') return <CashSlutt okt={okt} onNytt={onNytt} />

  const ferdig = hand.fase === 'ferdig'
  const plasser = PLASSER[okt.deltakere.length]
  const punkter = plasser.map((p) => PUNKT[p])
  const innsatser = plasser.map((p) => INNSATS[p])
  const bob = bobler(syn)
  const vant = ferdig ? vinnere(syn) : new Set<number>()
  const uthevet = ferdig ? vinnerKort(syn) : null
  const avslutt = () => (okt.form === 'cash' && ferdig ? oppdater(avsluttOkt) : onNytt())

  return (
    <main className="spill">
      <Topplinje okt={okt}>
        <Meny inn={inn} endre={endreInn} onMeny={onMeny} onAvslutt={avslutt} logg={{ nr: hand.nr, linjer: loggLinjer(syn) }} />
      </Topplinje>

      <div className={`bord n${okt.deltakere.length}`}>
        <div className="filt">
          <div className="board">
            {Array.from({ length: 5 }, (_, i) => {
              const k = syn.board[i]
              if (k === undefined) return <KortPlass key={`tom${i}`} />
              // Floppen snus ett og ett kort; turn og river med en gang.
              const forsinkelse = syn.board.length === 3 || i < 3 ? i * 110 : 0
              return (
                <KortFlate
                  key={k}
                  kort={k}
                  storrelse="middels"
                  klasse={`snu ${uthevingKlasse(k, uthevet)}`}
                  stil={{ animationDelay: `${forsinkelse}ms` }}
                />
              )
            })}
          </div>
          <Midten syn={syn} />
        </div>

        {syn.spillere.map((s, i) => (
          <Plass
            key={i}
            spiller={s}
            deltaker={okt.deltakere[i]}
            plass={plasser[i]}
            punkt={punkter[i]}
            nr={hand.nr}
            utdeling={(i - syn.knapp - 1 + syn.spillere.length) % syn.spillere.length}
            antall={syn.spillere.length}
            knapp={syn.knapp === i}
            tur={syn.tur === i}
            boble={ferdig ? sluttBoble(syn, i) : bob[i]}
            vinner={vant.has(i)}
            uthevet={uthevet}
            stil={okt.niva === 'blandet' && okt.deltakere[i].bot ? BOTER[okt.deltakere[i].bot].navn : null}
            hand={i === 0 && s.iHand && !s.foldet ? minHand(syn.mineKort, syn.board) : null}
          />
        ))}

        {syn.spillere.map(
          (s, i) =>
            s.satsetRunde > 0 && (
              <div key={`i${i}`} className="innsats" style={{ left: `${innsatser[i].x}%`, top: `${innsatser[i].y}%` }}>
                <span className="stabel" aria-hidden>
                  <i className="chip" />
                  <i className="chip" />
                  {s.satsetRunde >= syn.blinds.big * 3 && <i className="chip" />}
                </span>
                <span key={s.satsetRunde} className="innsats-tall">
                  {s.satsetRunde}
                </span>
              </div>
            ),
        )}

        <Chipsflyt syn={syn} punkter={punkter} innsatser={innsatser} />
      </div>

      <div className="under">
        {syn.lovlige ? (
          <Handlinger
            key={`${hand.nr}-${hand.logg.length}`}
            syn={syn}
            onHandling={(h) => oppdater((o) => (o.hand === hand ? handle(o, 0, h) : o))}
          />
        ) : !ferdig ? (
          <p className="venter">
            {syn.spillere[0].foldet ? 'Du har foldet. ' : ''}
            {syn.tur !== null && `${syn.spillere[syn.tur].navn} tenker …`}
          </p>
        ) : (
          <EtterHand key={hand.nr} okt={okt} inn={inn} oppdater={oppdater} onNytt={onNytt} />
        )}
      </div>
    </main>
  )
}

const uthevingKlasse = (k: Kort, uthevet: Set<Kort> | null) => (uthevet ? (uthevet.has(k) ? 'vinnerkort' : 'dempet') : '')

// Når hånden er ferdig: vinnerne får «+240», de som viste kort får navnet på hånden.
function sluttBoble(syn: Syn, sete: number): Boble | null {
  const netto = syn.resultat?.netto[sete] ?? 0
  const nr = syn.logg.length
  if (vinnere(syn).has(sete) && netto > 0) return { tekst: `+${netto}`, type: 'vinn', nr }
  const vist = syn.logg.find((h) => h.type === 'vis' && h.sete === sete)
  if (vist?.type === 'vis') return { tekst: handnavn(vist.verdi), type: 'vis', nr }
  return null
}

// Midt på filten: potten, eller hvem som vant når hånden er ferdig.
function Midten({ syn }: { syn: Syn }) {
  if (syn.fase === 'ferdig')
    return (
      <div className="midten">
        <div className="vinnerlinje">
          {resultatLinjer(syn).map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      </div>
    )
  return (
    <div className="midten">
      <div className="pott">
        {syn.potter.length <= 1 ? (
          <span>
            <i className="chip" /> Pot {syn.totalPott}
          </span>
        ) : (
          syn.potter.map((p, i) => (
            <span key={i}>
              <i className="chip" /> {i === 0 ? 'Pot' : 'Side pot'} {p.belop}
            </span>
          ))
        )}
      </div>
    </div>
  )
}

// Chips som glir: innsatsene inn i potten når en runde er ferdig, potten til vinneren til slutt.
// Utregnet fra loggen, så samme tilstand alltid gir samme bilde (ingen husking mellom tegninger).
function Chipsflyt({ syn, punkter, innsatser }: { syn: Syn; punkter: Punkt[]; innsatser: Punkt[] }) {
  const runder = innsatsPerRunde(syn)
  let sisteRunde = 0
  let runde = 0
  for (const h of syn.logg) {
    if (h.type === 'kort') runde++
    if (h.type === 'handling' || h.type === 'blind') sisteRunde = runde
  }
  const ferdig = syn.fase === 'ferdig'
  const samlet = ferdig || runde > sisteRunde // runden med de siste innsatsene er over
  const flyt: ReactNode[] = []
  if (samlet)
    runder[sisteRunde].forEach((belop, sete) => {
      if (belop > 0) flyt.push(<Flytt key={`inn-${syn.nr}-${sisteRunde}-${sete}`} fra={innsatser[sete]} til={MIDT} />)
    })
  if (ferdig)
    for (const sete of vinnere(syn))
      for (let i = 0; i < 3; i++)
        flyt.push(<Flytt key={`ut-${syn.nr}-${sete}-${i}`} fra={MIDT} til={punkter[sete]} forsinkelse={500 + i * 90} />)
  return <>{flyt}</>
}

function Flytt({ fra, til, forsinkelse = 0 }: { fra: Punkt; til: Punkt; forsinkelse?: number }) {
  const stil = {
    left: `${fra.x}%`,
    top: `${fra.y}%`,
    '--dx': til.x - fra.x,
    '--dy': til.y - fra.y,
    animationDelay: `${forsinkelse}ms`,
  } as CSSProperties
  return <i className="chip flytt" style={stil} aria-hidden />
}

// Lyd for det som nettopp skjedde (bare når lyd er på i menyen).
function useLyder(syn: Syn, pa: boolean) {
  const forrige = useRef({ nr: -1, lengde: 0, tur: false })
  useEffect(() => {
    const f = forrige.current
    const nyHand = f.nr !== syn.nr
    const nye = nyHand ? [] : syn.logg.slice(f.lengde)
    const duHarTur = syn.lovlige !== null
    forrige.current = { nr: syn.nr, lengde: syn.logg.length, tur: duHarTur }
    if (!pa) return
    let lyd: Lyd | null = nyHand ? 'kort' : null
    for (const h of nye) {
      if (h.type === 'pott' && h.vinnere.includes(0)) lyd = 'vinn'
      else if (lyd === 'vinn') continue
      else if (h.type === 'kort') lyd = 'kort'
      else if (h.type === 'handling' && h.handling !== 'fold' && lyd !== 'kort') lyd = h.handling === 'check' ? 'check' : 'chips'
    }
    if (lyd) spill(lyd)
    if (duHarTur && !f.tur) setTimeout(() => spill('tur'), lyd ? 180 : 0)
  }, [syn, pa])
}

// Én tynn linje øverst: spillform, blinds og hånd/nivå til venstre, resultat eller spillere igjen til høyre.
function Topplinje({ okt, children }: { okt: Okt; children: ReactNode }) {
  const b = blindsFor(okt)
  if (okt.form === 'cash') {
    const r = resultatCash(okt) // etter forrige hånd
    return (
      <header className="topplinje">
        <div className="info">
          <b>Cash</b> · {b.small}/{b.big} <span className="demp">· Hånd {okt.handNr}</span>
        </div>
        <b className={`hoyre ${r > 0 ? 'pluss' : r < 0 ? 'minus' : ''}`} title="Resultat">
          {r > 0 ? `+${r}` : r}
        </b>
        {children}
      </header>
    )
  }
  const igjen = henderIgjenPaNiva(okt)
  const iSpill = okt.deltakere.filter((d) => !d.ute).length
  return (
    <header className="topplinje">
      <div className="info">
        <b>Nivå {niva(okt) + 1}</b> · {b.small}/{b.big}{' '}
        <span className="demp">· {igjen === null ? 'siste nivå' : igjen === 1 ? 'nytt nivå neste hånd' : `nytt nivå om ${igjen}`}</span>
      </div>
      <span className="hoyre" title="Spillere igjen">
        <b>{iSpill}</b>/{okt.deltakere.length} igjen
      </span>
      {children}
    </header>
  )
}

function Plass(props: {
  spiller: SpillerSyn
  deltaker: Deltaker
  plass: string
  punkt: Punkt
  nr: number
  utdeling: number // rekkefølgen kortene deles ut i, fra venstre for knappen
  antall: number
  knapp: boolean
  tur: boolean
  boble: Boble | null
  vinner: boolean
  uthevet: Set<Kort> | null
  stil: string | null // personligheten, når nivået er Blandet
  hand?: string | null // navnet på hånden din (bare ditt sete)
}) {
  const { spiller: s, deltaker: d, plass, punkt, nr, utdeling, antall, knapp, tur, boble, vinner, uthevet, stil, hand } = props
  const meg = s.sete === 0
  const klasser = ['plass', plass, tur && 'tur', s.foldet && 'foldet', vinner && 'vinner', !s.iHand && 'ute', s.kort && !meg && 'apne']
  const storrelse = meg ? 'stor' : 'liten'
  // Kortene glir ut fra midten av bordet, ett om gangen rundt bordet.
  const plassStil = { left: `${punkt.x}%`, top: `${punkt.y}%`, '--dx': MIDT.x - punkt.x, '--dy': MIDT.y - punkt.y } as CSSProperties
  const utdelt = (k: number) => ({ animationDelay: `${(utdeling + k * antall) * 70}ms` })
  const stack = d.ute ? `Ute · ${d.plass}. plass` : !s.iHand ? 'Står over' : s.allIn ? 'All-in' : s.stack
  const dealer = knapp && (
    <span className="knapp-merke" title="Dealer">
      D
    </span>
  )

  return (
    <div className={klasser.filter(Boolean).join(' ')} style={plassStil}>
      <div className="plass-kort">
        {s.kort
          ? s.kort.map((k, j) => (
              <KortFlate
                key={`${nr}-${k}`}
                kort={k}
                storrelse={storrelse}
                klasse={`${meg ? 'utdelt' : 'snu'} ${uthevingKlasse(k, uthevet)}`}
                stil={meg ? utdelt(j) : undefined}
              />
            ))
          : s.iHand && !s.foldet
            ? [0, 1].map((j) => <KortRygg key={`${nr}-r${j}`} storrelse={storrelse} klasse="utdelt" stil={utdelt(j)} />)
            : null}
      </div>
      {meg ? (
        <div className="min-stripe">
          <span className="plass-navn">
            {dealer}
            {s.navn}
          </span>
          <span className="plass-stack">{stack}</span>
          {hand && <span className="min-hand">{hand}</span>}
        </div>
      ) : (
        <>
          <div className="avatar" style={{ '--farge': FARGER[(s.sete - 1) % FARGER.length] } as CSSProperties} aria-hidden>
            {s.navn.slice(0, 1)}
            {dealer}
          </div>
          <div className="plass-info">
            <span className="plass-navn">{s.navn}</span>
            <span className="plass-stack">{stack}</span>
          </div>
          {stil && <div className="plass-stil">{stil}</div>}
        </>
      )}
      {boble && (
        <div key={boble.nr} className={`boble ${boble.type}`}>
          {boble.tekst}
        </div>
      )}
    </div>
  )
}

function EtterHand(props: { okt: Okt; inn: Innstillinger; oppdater: Oppdater; onNytt: () => void }) {
  const { okt, inn, oppdater, onNytt } = props
  const meg = okt.deltakere[0]
  let melding: string | null = null
  let knapper: ReactNode

  if (okt.form === 'turnering' && meg.ute) {
    melding = `Du er ute. Du endte på ${meg.plass}. plass av ${okt.deltakere.length}.`
    knapper = <button className="knapp hoved" onClick={onNytt}>Nytt spill</button>
  } else if (okt.ferdig) {
    melding = 'Du vant turneringen!'
    knapper = <button className="knapp hoved" onClick={onNytt}>Nytt spill</button>
  } else if (okt.form === 'cash' && meg.stack === 0) {
    melding = 'Du er tom for chips.'
    knapper = (
      <>
        <button className="knapp" onClick={() => oppdater(avsluttOkt)}>Reis deg</button>
        <button className="knapp hoved" onClick={() => oppdater((o) => startHand(kjopInn(o)))}>
          Kjøp inn {CASH.start}
        </button>
      </>
    )
  } else {
    knapper = (
      <>
        {okt.form === 'cash' && <button className="knapp" onClick={() => oppdater(avsluttOkt)}>Reis deg</button>}
        <NesteHand auto={inn.autoNeste} kan={kanStarteHand(okt)} onNeste={() => oppdater((o) => (kanStarteHand(o) ? startHand(o) : o))} />
      </>
    )
  }

  return (
    <div className="etter">
      {melding && <p className="melding">{melding}</p>}
      <div className="knapper">{knapper}</div>
    </div>
  )
}

// «Neste hånd», som teller ned og går av seg selv når det er slått på i menyen.
function NesteHand({ auto, kan, onNeste }: { auto: boolean; kan: boolean; onNeste: () => void }) {
  const [igjen, setIgjen] = useState(Math.ceil(AUTO_NESTE_MS / 1000))
  const neste = useRef(onNeste)
  useEffect(() => {
    neste.current = onNeste
  })
  useEffect(() => {
    if (!auto || !kan) return
    const slutt = Date.now() + AUTO_NESTE_MS
    const id = setInterval(() => {
      const s = Math.ceil((slutt - Date.now()) / 1000)
      if (s <= 0) {
        clearInterval(id)
        neste.current()
      } else setIgjen(s)
    }, 200)
    return () => clearInterval(id)
  }, [auto, kan])
  return (
    <button className="knapp hoved" disabled={!kan} onClick={onNeste} autoFocus>
      Neste hånd{auto && kan ? ` (${igjen})` : ''}
    </button>
  )
}

function CashSlutt({ okt, onNytt }: { okt: Okt; onNytt: () => void }) {
  const meg = okt.deltakere[0]
  const r = resultatCash(okt)
  return (
    <main className="side">
      <h1>Takk for spillet</h1>
      <dl className="oppsummering">
        <dt>Hender spilt</dt>
        <dd>{okt.handNr}</dd>
        <dt>Kjøpt inn for</dt>
        <dd>{meg.innkjop}</dd>
        <dt>Går fra bordet med</dt>
        <dd>{meg.stack}</dd>
        <dt>Resultat</dt>
        <dd className={r > 0 ? 'pluss' : r < 0 ? 'minus' : ''}>{r > 0 ? `+${r}` : r}</dd>
      </dl>
      <button className="knapp hoved stor" onClick={onNytt}>
        Nytt spill
      </button>
    </main>
  )
}
