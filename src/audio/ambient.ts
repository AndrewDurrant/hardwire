import type { Ambient } from '@/types'
import { debug, ensureAudio, noiseBuffer, setBackgroundActive, type Graph } from './engine'

/**
 * The optional background layer: pink or brown noise, or an experimental 10 Hz alpha binaural
 * beat (200 Hz in the left ear, 210 Hz in the right; needs headphones).
 *
 * Analog-style drift: every few seconds the layer picks a new random target for its tone (noise
 * filter cutoff) and level (±1.5 dB) and glides there slowly, so it breathes like an analog
 * oscillator and never repeats. The binaural tones drift in pitch together, keeping the 10 Hz
 * difference exact.
 */
interface Layer {
  kind: Exclude<Ambient, 'off'>
  level: GainNode
  stop: () => void
}

let current: Layer | null = null
const buffers = new Map<string, AudioBuffer>()

const LEVEL: Record<Layer['kind'], number> = { pink: 0.5, brown: 0.6, alpha: 0.35 }
const LOOP_SECONDS = 20

const between = (lo: number, hi: number) => lo + Math.random() * (hi - lo)
const dbToGain = (db: number) => 10 ** (db / 20)

/** Start the layer on a graph. Returns a stop function. Exported for offline tests. */
export function startLayer(g: Graph, kind: Layer['kind'], volume: number, drift = true): Layer {
  const { ctx } = g
  const level = ctx.createGain()
  level.gain.value = 0.0001
  const wander = ctx.createGain()
  wander.connect(level).connect(g.background)
  const sources: AudioScheduledSourceNode[] = []
  let tone: AudioParam[] = []
  let toneRange: [number, number] = [0, 0]

  if (kind === 'alpha') {
    const merge = ctx.createChannelMerger(2)
    merge.connect(wander)
    const oscs = [200, 210].map((f, ch) => {
      const o = ctx.createOscillator()
      o.frequency.value = f
      o.connect(merge, 0, ch)
      return o
    })
    sources.push(...oscs)
    // detune in cents moves both ears together, so the beat stays 10 Hz
    tone = oscs.map((o) => o.detune)
    toneRange = [-25, 25]
  } else {
    let buf = buffers.get(kind)
    if (!buf) buffers.set(kind, (buf = noiseBuffer(ctx, LOOP_SECONDS, kind)))
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    const colour = ctx.createBiquadFilter()
    colour.type = 'lowpass'
    colour.frequency.value = kind === 'brown' ? 700 : 1000
    colour.Q.value = 0.4
    src.connect(colour).connect(wander)
    sources.push(src)
    tone = [colour.frequency]
    toneRange = kind === 'brown' ? [450, 1000] : [650, 1200]
  }
  sources.forEach((s) => s.start())
  setBackgroundActive(true, g)

  let timer: ReturnType<typeof setTimeout> | undefined
  const step = () => {
    const t = ctx.currentTime
    const next = between(toneRange[0], toneRange[1])
    tone.forEach((p) => p.setTargetAtTime(next, t, 2.5))
    wander.gain.setTargetAtTime(dbToGain(between(-1.5, 1.5)), t, 2.5)
    timer = setTimeout(step, between(3000, 7000))
  }
  if (drift) step()

  const layer: Layer = {
    kind,
    level,
    stop: () => {
      clearTimeout(timer)
      const t = ctx.currentTime
      level.gain.setTargetAtTime(0.0001, t, 0.15)
      sources.forEach((s) => s.stop(t + 0.8))
      setTimeout(() => level.disconnect(), 1000)
      setBackgroundActive(false, g)
    },
  }
  setLevel(layer, g, volume, 0.6)
  return layer
}

function setLevel(layer: Layer, g: Graph, volume: number, ramp = 0.05) {
  layer.level.gain.setTargetAtTime(Math.max(0.0001, volume * volume * LEVEL[layer.kind]), g.ctx.currentTime, ramp)
}

export function setAmbient(kind: Ambient, volume: number) {
  const g = ensureAudio()
  if (!g) return
  if (current && current.kind === kind) return setLevel(current, g, volume)
  stopAmbient()
  if (kind !== 'off') current = startLayer(g, kind, volume, debug.drift)
}

export function stopAmbient() {
  current?.stop()
  current = null
}
