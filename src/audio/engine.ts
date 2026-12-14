import type { Voice } from './palettes'
import { hz as midiHz } from './notes'

/**
 * One shared AudioContext, created on first use. Output chain:
 *
 *   voices / ambient → master gain → low-pass 5 kHz → limiter → speakers
 *
 * The low-pass keeps everything out of the 2–5 kHz range where ears are most sensitive to
 * harshness; the compressor works as a safety limiter so stacked sounds never get loud.
 */
interface Graph {
  ctx: AudioContext
  master: GainNode
  white: AudioBuffer
}

let graph: Graph | null = null
let active = 0
const MAX_VOICES = 24
let volume = 0.6

export const audioSupported = () => typeof window !== 'undefined' && 'AudioContext' in window

/** Create (or wake) the audio graph. Browsers only allow sound after a user gesture. */
export function ensureAudio(): Graph | null {
  if (!audioSupported()) return null
  if (!graph) {
    const ctx = new AudioContext({ latencyHint: 'interactive' })
    const master = ctx.createGain()
    master.gain.value = curve(volume)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 5000
    lp.Q.value = 0.5
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -16
    limiter.knee.value = 8
    limiter.ratio.value = 6
    limiter.attack.value = 0.003
    limiter.release.value = 0.2
    master.connect(lp).connect(limiter).connect(ctx.destination)
    graph = { ctx, master, white: noiseBuffer(ctx, 0.5, 'white') }
  }
  if (graph.ctx.state === 'suspended') void graph.ctx.resume()
  return graph
}

export const getGraph = () => graph

/** Perceived loudness is roughly logarithmic; squaring the slider value feels even across its range. */
const curve = (v: number) => v * v

export function setVolume(v: number) {
  volume = v
  if (graph) graph.master.gain.setTargetAtTime(curve(v), graph.ctx.currentTime, 0.03)
}

/** Shared noise buffers: white for clicks, pink and brown for the background layer. */
export function noiseBuffer(ctx: BaseAudioContext, seconds: number, color: 'white' | 'pink' | 'brown') {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0 // prettier-ignore
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    if (color === 'white') d[i] = w
    else if (color === 'pink') {
      // Paul Kellet's pink noise filter
      b0 = 0.99886 * b0 + w * 0.0555179
      b1 = 0.99332 * b1 + w * 0.0750759
      b2 = 0.969 * b2 + w * 0.153852
      b3 = 0.8665 * b3 + w * 0.3104856
      b4 = 0.55 * b4 + w * 0.5329522
      b5 = -0.7616 * b5 - w * 0.016898
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
      b6 = w * 0.115926
    } else {
      // brown: leaky integration of white noise
      last = (last + 0.02 * w) / 1.02
      d[i] = last * 3.5
    }
  }
  return buf
}

/** Gain envelope: quick fade in (no clicks), exponential fade out. */
function envelope(ctx: AudioContext, t: number, peak: number, attack: number, decay: number) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(Math.max(peak, 0.0002), t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
  return g
}

function panner(ctx: AudioContext, pan: number, dest: AudioNode) {
  if (!pan) return dest
  const p = ctx.createStereoPanner()
  p.pan.value = pan
  p.connect(dest)
  return p
}

/** Start a source, count it as an active voice, and clean up when it ends. */
function run(src: AudioScheduledSourceNode, t: number, end: number) {
  active++
  src.onended = () => {
    active--
    src.disconnect()
  }
  src.start(t)
  src.stop(end)
}

/** ±2%: enough that fast typing doesn't sound mechanical, small enough to stay predictable. */
const humanize = (f: number) => f * (1 + (Math.random() - 0.5) * 0.04)

function voice(g: Graph, x: Voice, t: number) {
  const { ctx, master } = g
  switch (x.v) {
    case 'thock': {
      const out = panner(ctx, x.pan, master)
      const f = humanize(x.hz)
      const osc = ctx.createOscillator()
      osc.frequency.setValueAtTime(f, t)
      osc.frequency.exponentialRampToValueAtTime(x.endHz * (f / x.hz), t + 0.03)
      const env = envelope(ctx, t, x.level, 0.003, 0.07)
      osc.connect(env).connect(out)
      run(osc, t, t + 0.09)
      // faint key click: a few ms of band-passed noise
      const n = ctx.createBufferSource()
      n.buffer = g.white
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 1500
      bp.Q.value = 0.9
      n.connect(bp)
        .connect(envelope(ctx, t, x.level * 0.15, 0.001, 0.012))
        .connect(out)
      run(n, t, t + 0.02)
      return
    }
    case 'pluck': {
      const out = panner(ctx, x.pan, master)
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = x.muffle ? 600 : 3000
      const env = envelope(ctx, t, x.level, 0.004, x.muffle ? 0.12 : 0.22)
      lp.connect(env).connect(out)
      const f = humanize(x.hz)
      const tri = ctx.createOscillator()
      tri.type = 'triangle'
      tri.frequency.value = f
      tri.connect(lp)
      run(tri, t, t + 0.3)
      const oct = ctx.createOscillator()
      oct.frequency.value = f * 2
      const og = ctx.createGain()
      og.gain.value = 0.15
      oct.connect(og).connect(lp)
      run(oct, t, t + 0.3)
      return
    }
    case 'bump': {
      const osc = ctx.createOscillator()
      osc.frequency.setValueAtTime(x.hz, t)
      osc.frequency.exponentialRampToValueAtTime(x.hz * 0.85, t + 0.1)
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 400
      osc
        .connect(lp)
        .connect(envelope(ctx, t, x.level, 0.006, 0.12))
        .connect(master)
      run(osc, t, t + 0.15)
      return
    }
    case 'kick': {
      const osc = ctx.createOscillator()
      osc.frequency.setValueAtTime(120, t)
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.12)
      osc.connect(envelope(ctx, t, x.level, 0.002, 0.28)).connect(master)
      run(osc, t, t + 0.32)
      return
    }
    case 'metal': {
      const out = panner(ctx, x.pan, master)
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = x.hz * 1.2
      bp.Q.value = 2
      bp.connect(envelope(ctx, t, x.level, 0.002, 0.05)).connect(out)
      const f = humanize(x.hz)
      for (const mult of [1, 1.5]) {
        const o = ctx.createOscillator()
        o.type = 'triangle'
        o.frequency.value = f * mult
        o.connect(bp)
        run(o, t, t + 0.07)
      }
      return
    }
    case 'thud': {
      const n = ctx.createBufferSource()
      n.buffer = g.white
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 250
      n.connect(lp)
        .connect(envelope(ctx, t, x.level, 0.004, 0.1))
        .connect(master)
      run(n, t, t + 0.12)
      return
    }
    case 'tone': {
      const osc = ctx.createOscillator()
      osc.frequency.value = x.hz
      osc.connect(envelope(ctx, t, x.level, 0.003, x.dur)).connect(master)
      run(osc, t, t + x.dur + 0.02)
      return
    }
    case 'chord': {
      const t0 = t + (x.delay ?? 0)
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      if (x.sweep) {
        lp.frequency.setValueAtTime(300, t0)
        lp.frequency.exponentialRampToValueAtTime(2600, t0 + x.dur * 0.7)
      } else lp.frequency.value = 1800
      lp.connect(master)
      const level = x.level / Math.sqrt(x.notes.length)
      x.notes.forEach((m, i) => {
        const at = t0 + i * x.arp
        const o = ctx.createOscillator()
        o.type = 'triangle'
        o.frequency.value = midiHz(m)
        o.connect(envelope(ctx, at, level, 0.03, x.dur)).connect(lp)
        run(o, at, at + x.dur + 0.05)
      })
      return
    }
  }
}

/** Play a recipe now, or at an exact AudioContext time (for the click track). */
export function play(voices: Voice[], at?: number) {
  const g = ensureAudio()
  if (!g || g.ctx.state !== 'running') return
  const t = at ?? g.ctx.currentTime + 0.005
  for (const x of voices) {
    // Under heavy load drop keystroke sounds, never the musical ones.
    if (active >= MAX_VOICES && x.v !== 'chord') continue
    voice(g, x, t)
  }
}

/** For tests. */
export function _resetAudio() {
  graph = null
  active = 0
}
