import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Artifact-bygget (Claude-sete og trener) kommer i steg 6, se docs/PRODUCT.md §8.
export default defineConfig({ plugins: [react()] })
