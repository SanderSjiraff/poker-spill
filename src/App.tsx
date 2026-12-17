import { useCallback, useState } from 'react'
import { nyOkt, startHand, type Okt } from './motor/okt'
import { nyttFro } from './motor/tilfeldig'
import { Bord } from './ui/Bord'
import { Oppsett } from './ui/Oppsett'

// To skjermer: hovedmenyen (oppsett) og bordet. Går du til hovedmenyen midt i et spill, tas
// spillet vare på så du kan fortsette. Økten lagres ikke mellom besøk ennå (PRODUCT.md §8, steg 7).
export default function App() {
  const [okt, setOkt] = useState<Okt | null>(null)
  const [iMenyen, setIMenyen] = useState(true)
  const oppdater = useCallback((f: (o: Okt) => Okt) => setOkt((o) => (o ? f(o) : o)), [])
  const onMeny = useCallback(() => setIMenyen(true), [])
  const onNytt = useCallback(() => {
    setOkt(null)
    setIMenyen(true)
  }, [])

  if (iMenyen || !okt) {
    // Ferdig cash-økt eller turnering der du er ute: ingenting å fortsette.
    const pagar = okt && !okt.ferdig && !okt.deltakere[0].ute ? okt : null
    return (
      <Oppsett
        pagar={pagar}
        onFortsett={() => setIMenyen(false)}
        onStart={(valg) => {
          setOkt(startHand(nyOkt({ ...valg, fro: nyttFro() })))
          setIMenyen(false)
        }}
      />
    )
  }
  return <Bord okt={okt} oppdater={oppdater} onMeny={onMeny} onNytt={onNytt} />
}
