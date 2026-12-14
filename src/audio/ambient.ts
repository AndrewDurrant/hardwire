import type { Ambient } from '@/types'
import { ensureAudio, noiseBuffer } from './engine'

/**
 * The optional background layer: pink or brown noise, or an experimental 10 Hz alpha binaural
 * beat (200 Hz in the left ear, 210 Hz in the right; needs headphones). Fades in and out.
 */
let current: { kind: Ambient; gain: GainNode; stop: () => void } | null = null
const buffers = new Map<string, AudioBuffer>()

const LEVEL: Record<Exclude<Ambient, 'off'>, number> = { pink: 0.5, brown: 0.6, alpha: 0.35 }

export function setAmbient(kind: Ambient, volume: number) {
  if (current?.kind === kind) {
    if (kind !== 'off') setLevel(volume, kind)
    return
  }
  stopAmbient()
  if (kind === 'off') return
  const g = ensureAudio()
  if (!g) return
  const { ctx, master } = g
  const gain = ctx.createGain()
  gain.gain.value = 0.0001
  gain.connect(master)
  const sources: AudioScheduledSourceNode[] = []

  if (kind === 'alpha') {
    const merge = ctx.createChannelMerger(2)
    merge.connect(gain)
    ;[200, 210].forEach((f, ch) => {
      const o = ctx.createOscillator()
      o.frequency.value = f
      o.connect(merge, 0, ch)
      sources.push(o)
    })
  } else {
    let buf = buffers.get(kind)
    if (!buf) buffers.set(kind, (buf = noiseBuffer(ctx, 8, kind)))
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    src.connect(gain)
    sources.push(src)
  }
  sources.forEach((s) => s.start())
  current = {
    kind,
    gain,
    stop: () => {
      const t = ctx.currentTime
      gain.gain.setTargetAtTime(0.0001, t, 0.15)
      sources.forEach((s) => s.stop(t + 0.8))
      setTimeout(() => gain.disconnect(), 1000)
    },
  }
  setLevel(volume, kind, 0.6)
}

function setLevel(volume: number, kind: Exclude<Ambient, 'off'>, ramp = 0.05) {
  const g = ensureAudio()
  if (!g || !current) return
  current.gain.gain.setTargetAtTime(Math.max(0.0001, volume * volume * LEVEL[kind]), g.ctx.currentTime, ramp)
}

export function stopAmbient() {
  current?.stop()
  current = null
}
