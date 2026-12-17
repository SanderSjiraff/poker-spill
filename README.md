# poker-spill

Texas Hold'em (no-limit) mot datamotstandere i nettleseren. Bare lekepenger.

- **Cash game** (blinds 1/2, kjøp inn igjen om du går tom) eller **turnering** (alle starter med
  1500, blinds øker hver 10. hånd).
- Du mot 1–5 boter, på nivåene **Lett**, **Middels** eller **Blandet**, der hver motstander har sin
  egen stil: Klippen (stram og passiv), Haien (stram og aggressiv), Synestasjonen (caller alt) og
  Galningen (bløffer og raiser).
- Animasjoner, handlingsbobler og vinnerkortene løftet fram ved showdown. Meny med tempo,
  automatisk neste hånd og lyd. Fungerer på mobil.

Pokerordene på skjermen er engelske (fold, call, raise …), resten er på norsk.

## Kom i gang

Krever Node 24 eller nyere.

```sh
npm install
npm run dev        # åpner på http://localhost:5173
npm run dev:mobil  # det samme, men synlig for mobilen på samme nett
```

## Skript

| Skript | Hva |
|---|---|
| `npm test` | Alle testene (Vitest), blant annet 10 000 tilfeldige hender mot reglene og alle 2 598 960 femkortshender |
| `npm run lint` | oxlint |
| `npm run build` | Typesjekk og bygg til `dist/` |
| `npm run sim` | Lar botene spille mot hverandre og viser hvem som vinner (se under) |

### Simulatoren

```sh
npm run sim                      # alle botene mot Lett og Middels
npm run sim -- haien middels     # to bestemte
npm run sim -- middels lett --hender 2000 --okter 6 --turneringer 30 --fro 7
```

Hver økt spilles to ganger med de samme kortene og botene byttet om på setene («duplikat»), så
kortflaksen jevner seg ut. Svaret er big blinds vunnet per 100 hender og snittplass i turnering.

## Slik er koden bygd

| Mappe | Innhold |
|---|---|
| `src/motor/` | Reglene, uten React: kort, håndverdi, innsatsrunder, side pots, økter. Alt tilfeldig går gjennom et frø, så samme frø gir samme spill. |
| `src/boter/` | Botene. De får bare se det en spiller ser (`synFor`), aldri kortstokken eller andres kort. |
| `src/sim/` | Simulatoren. |
| `src/ui/` | Skjermen (React). |
| `scripts/` | `npm run sim` (kjøres med Node direkte). |
