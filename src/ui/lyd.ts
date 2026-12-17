// Små lyder laget med Web Audio, ingen lydfiler. Av som standard (menyen ⚙).
export type Lyd = 'kort' | 'chips' | 'check' | 'vinn' | 'tur'

let ctx: AudioContext | null = null

function lydkontekst(): AudioContext | null {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null // nettleseren støtter ikke lyd
  }
}

function tone(c: AudioContext, frekvens: number, start: number, lengde: number, styrke: number, form: OscillatorType = 'sine') {
  const osc = c.createOscillator()
  const vol = c.createGain()
  osc.type = form
  osc.frequency.value = frekvens
  vol.gain.setValueAtTime(0, start)
  vol.gain.linearRampToValueAtTime(styrke, start + 0.005)
  vol.gain.exponentialRampToValueAtTime(0.0001, start + lengde)
  osc.connect(vol).connect(c.destination)
  osc.start(start)
  osc.stop(start + lengde + 0.02)
}

function sus(c: AudioContext, start: number, lengde: number, styrke: number, frekvens: number) {
  const lengdeProver = Math.ceil(c.sampleRate * lengde)
  const buffer = c.createBuffer(1, lengdeProver, c.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < lengdeProver; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / lengdeProver)
  const kilde = c.createBufferSource()
  kilde.buffer = buffer
  const filter = c.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = frekvens
  const vol = c.createGain()
  vol.gain.value = styrke
  kilde.connect(filter).connect(vol).connect(c.destination)
  kilde.start(start)
}

export function spill(lyd: Lyd): void {
  const c = lydkontekst()
  if (!c) return
  const na = c.currentTime
  switch (lyd) {
    case 'kort':
      sus(c, na, 0.07, 0.5, 2500)
      break
    case 'chips':
      tone(c, 2100, na, 0.05, 0.08, 'triangle')
      tone(c, 1700, na + 0.045, 0.06, 0.07, 'triangle')
      break
    case 'check':
      sus(c, na, 0.04, 0.35, 900)
      break
    case 'vinn':
      ;[523, 659, 784, 1047].forEach((f, i) => tone(c, f, na + i * 0.09, 0.22, 0.09))
      break
    case 'tur':
      tone(c, 880, na, 0.18, 0.06)
      break
  }
}
