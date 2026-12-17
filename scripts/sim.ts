// npm run sim -- [type-a] [type-b] [--hender 1000] [--okter 4] [--turneringer 20] [--seter 6] [--fro 1]
// Lar to bottyper spille mot hverandre (PRODUCT.md §6). Uten typer: alle mot Lett og Middels.
import { parseArgs } from 'node:util'
import { BOTER } from '../src/boter/index.ts'
import type { BotType } from '../src/motor/okt.ts'
import { sammenlign } from '../src/sim/sim.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    hender: { type: 'string', default: '1000' },
    okter: { type: 'string', default: '4' },
    turneringer: { type: 'string', default: '20' },
    seter: { type: 'string', default: '6' },
    fro: { type: 'string', default: '1' },
  },
})

const typer = Object.keys(BOTER) as BotType[]
for (const p of positionals)
  if (!typer.includes(p as BotType)) {
    console.error(`Ukjent bot «${p}». Velg blant: ${typer.join(', ')}`)
    process.exit(1)
  }

const tall = (s: string) => Number.parseInt(s, 10)
const opp = {
  henderPerOkt: tall(values.hender),
  cashOkter: tall(values.okter),
  turneringer: tall(values.turneringer),
  seter: tall(values.seter),
  fro: tall(values.fro),
}

const par: [BotType, BotType][] =
  positionals.length === 2
    ? [[positionals[0] as BotType, positionals[1] as BotType]]
    : (['lett', 'middels'] as const).flatMap((mot) => typer.filter((a) => a !== mot && a !== 'lett').map((a): [BotType, BotType] => [a, mot]))

const fortegn = (x: number) => (x > 0 ? '+' : '') + x.toFixed(0)
console.log(
  `${opp.seter} seter, halvparten hver. Cash: ${opp.cashOkter} × ${opp.henderPerOkt} hender. ` +
    `Turnering: ${opp.turneringer}. Duplikat (samme kort, setene byttet).\n`,
)
console.log('Bot             mot          Cash bb/100   Turnering: seire  snittplass')
for (const [a, b] of par) {
  const start = performance.now()
  const s = sammenlign(a, b, opp)
  const tid = ((performance.now() - start) / 1000).toFixed(1)
  console.log(
    `${BOTER[a].navn.padEnd(15)} ${BOTER[b].navn.padEnd(12)} ${fortegn(s.cash.bb100[0]).padStart(11)}   ` +
      `${(s.turnering.seire[0] * 100).toFixed(0).padStart(5)} %  ${s.turnering.snittplass[0].toFixed(2).padStart(10)}` +
      ` (mot ${s.turnering.snittplass[1].toFixed(2)})   ${tid} s`,
  )
}
console.log(`\nSnittplass ${String((opp.seter + 1) / 2).replace('.', ',')} = like gode. Lavere er bedre.`)
