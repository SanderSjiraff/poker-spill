import { createHash } from 'node:crypto'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Filene i public/ som også skal virke uten nett.
const OFFENTLIGE = ['favicon.svg', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']

// Offline-filen (sw.js) lages ved bygging, med lista over alle filene spillet trenger. Da virker
// hele spillet uten nett etter første besøk. Siden selv hentes fra nettet først (når det er nett),
// så en ny versjon kommer med en gang du åpner appen. Gammel versjon slettes når den nye er klar.
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_, bunt) {
      const filer = [...new Set(['./', ...[...Object.keys(bunt), 'index.html', ...OFFENTLIGE].map((f) => `./${f}`)])].sort()
      const versjon = createHash('sha256').update(filer.join('\n')).digest('hex').slice(0, 12)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: lagSw(versjon, filer) })
    },
  }
}

const lagSw = (versjon: string, filer: string[]) => `// Laget av vite.config.ts ved bygging. Ikke rediger.
const CACHE = 'pokerbord-${versjon}'
const FILER = ${JSON.stringify(filer)}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILER)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((navn) => Promise.all(navn.filter((n) => n.startsWith('pokerbord-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const r = e.request
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return
  if (r.mode === 'navigate') {
    // Siden: nettet først (ny versjon), lagret kopi uten nett.
    e.respondWith(
      fetch(r)
        .then((svar) => {
          if (svar.ok) {
            const kopi = svar.clone()
            caches.open(CACHE).then((c) => c.put('./', kopi))
          }
          return svar
        })
        .catch(() => caches.match('./', { ignoreVary: true })),
    )
    return
  }
  // Resten (filnavn med hash, ikoner): lagret kopi først. ignoreVary: JS og CSS hentes med en
  // Origin-header som ikke var med da filene ble lagret, og «Vary: Origin» ville ellers gitt bom.
  e.respondWith(caches.match(r, { ignoreVary: true }).then((lagret) => lagret ?? fetch(r)))
})
`

// base './': filene hentes relativt, så samme bygg virker på GitHub Pages (/poker-spill/) og
// andre steder. Artifact-bygget (Claude-sete og trener) kommer i steg 6, se docs/PRODUCT.md §8.
export default defineConfig({ base: './', plugins: [react(), offline()] })
