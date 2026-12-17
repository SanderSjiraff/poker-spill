// Lar Node kjøre TypeScript-filene i src/ direkte: importer uten filendelse får .ts (eller /index.ts).
// (Node fjerner typene selv; Vite trenger ikke dette.)
import { registerHooks } from 'node:module'

registerHooks({
  resolve(spesifikator, kontekst, neste) {
    try {
      return neste(spesifikator, kontekst)
    } catch (feil) {
      if (!spesifikator.startsWith('.') || /\.[cm]?[jt]sx?$/.test(spesifikator)) throw feil
      try {
        return neste(`${spesifikator}.ts`, kontekst)
      } catch {
        return neste(`${spesifikator}/index.ts`, kontekst) // mappe
      }
    }
  },
})
