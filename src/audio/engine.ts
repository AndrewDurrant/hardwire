import type { Voice } from './palettes'
import { hz as midiHz } from './notes'

/**
 * The audio graph. Keys and background travel separate paths and only meet at the output,
 * so nothing a keystroke does can change the background's level:
 *
 *   voices ─→ keys volume → low-pass 5 kHz → low shelf → keys limiter ─┐
 *                                                                      ├─→ output → safety limiter → speakers
 *   background ─→ background bus → low-pass 1.2 kHz ───────────────────┘
 *
 * - The 5 kHz low-pass keeps key sounds out of the 2–5 kHz range where ears hear harshness.
 * - The keys limiter tames stacked keystrokes and only ever acts on keys.
 * - With a background playing, the low shelf thins the keys below ~160 Hz and the background is
 *   capped at ~1.2 kHz, so each layer has its own part of the spectrum and neither masks the other.
 * - The safety limiter sits at -1 dBFS: it never touches normal levels, it only stops clipping.
 */
export interface Graph {
  ctx: BaseAudioContext
  /** where voices connect; its gain is the keys volume */
  keys: GainNode
  /** low shelf on the keys, cut while a background plays */
  shelf: BiquadFilterNode
  /** where the background layer connects */
  background: GainNode
  /** sound on/off */
  out: GainNode
  white: AudioBuffer
}

const SHELF_CUT_DB = -9

/**
 * Listening-test switches, for finding by ear what a measurement can't. Only the dev server
 * reads them (from localStorage); production always uses these defaults.
 */
export interface AudioDebug {
  click: 'noise' | 'tick' | 'off'
  shelf: boolean
  keysLimiter: boolean
  safety: boolean
  drift: boolean
}
export const DEBUG_DEFAULTS: AudioDebug = { click: 'noise', shelf: true, keysLimiter: true, safety: true, drift: true }
export const DEBUG_KEY = 'hardwire-audio-debug'
export const debug: AudioDebug = { ...DEBUG_DEFAULTS }
if (import.meta.env.DEV && typeof localStorage !== 'undefined') {
  try {
    Object.assign(debug, JSON.parse(localStorage.getItem(DEBUG_KEY) ?? '{}'))
  } catch {
    /* ignore a malformed value */
  }
}

/** Build the graph on any context: the live AudioContext, or an OfflineAudioContext in tests. */
export function buildGraph(ctx: BaseAudioContext): Graph {
  const keys = ctx.createGain()
  keys.gain.value = curve(volume)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 5000
  lp.Q.value = 0.5
  const shelf = ctx.createBiquadFilter()
  shelf.type = 'lowshelf'
  shelf.frequency.value = 160
  shelf.gain.value = 0
  const keysLimiter = ctx.createDynamicsCompressor()
  keysLimiter.threshold.value = -10
  keysLimiter.knee.value = 6
  keysLimiter.ratio.value = 4
  keysLimiter.attack.value = 0.003
  keysLimiter.release.value = 0.12

  const background = ctx.createGain()
  const bgLp = ctx.createBiquadFilter()
  bgLp.type = 'lowpass'
  bgLp.frequency.value = 1200
  bgLp.Q.value = 0.5

  const out = ctx.createGain()
  const safety = ctx.createDynamicsCompressor()
  safety.threshold.value = -1
  safety.knee.value = 0
  safety.ratio.value = 20
  safety.attack.value = 0.001
  safety.release.value = 0.1

  keys.connect(lp).connect(shelf)
  if (debug.keysLimiter) shelf.connect(keysLimiter).connect(out)
  else shelf.connect(out)
  background.connect(bgLp).connect(out)
  if (debug.safety) out.connect(safety).connect(ctx.destination)
  else out.connect(ctx.destination)
  return { ctx, keys, shelf, background, out, white: noiseBuffer(ctx, 0.5, 'white') }
}

let graph: Graph | null = null
let live: AudioContext | null = null
let active = 0
const MAX_VOICES = 24
let volume = 0.6

export const audioSupported = () => typeof window !== 'undefined' && 'AudioContext' in window

/** Create (or wake) the live audio graph. Browsers only allow sound after a user gesture. */
export function ensureAudio(): Graph | null {
  if (!audioSupported()) return null
  if (!graph) {
    live = new AudioContext({ latencyHint: 'interactive' })
    graph = buildGraph(live)
  }
  if (live?.state === 'suspended') void live.resume()
  return graph
}

export const getGraph = () => graph
export const getContext = () => live

/** Perceived loudness is roughly logarithmic; squaring the slider value feels even across its range. */
const curve = (v: number) => v * v

/** Keys volume (the Volume slider). The background has its own level. */
export function setVolume(v: number) {
  volume = v
  if (graph) graph.keys.gain.setTargetAtTime(curve(v), graph.ctx.currentTime, 0.03)
}

/** Sound on/off for everything, with a short fade. */
export function setOutput(on: boolean) {
  if (graph) graph.out.gain.setTargetAtTime(on ? 1 : 0, graph.ctx.currentTime, 0.05)
}

/** Make room in the low end for a background layer (smoothly, over about half a second). */
export function setBackgroundActive(on: boolean, g: Graph | null = graph) {
  if (g) g.shelf.gain.setTargetAtTime(on && debug.shelf ? SHELF_CUT_DB : 0, g.ctx.currentTime, 0.15)
}

/**
 * Noise buffers: white for clicks, pink and brown for the background. The end of the buffer is
 * crossfaded into its start so it loops without a seam.
 */
export function noiseBuffer(ctx: BaseAudioContext, seconds: number, color: 'white' | 'pink' | 'brown') {
  const len = Math.floor(ctx.sampleRate * seconds)
  const fade = color === 'white' ? 0 : Math.floor(ctx.sampleRate * 0.1)
  const raw = new Float32Array(len + fade)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0 // prettier-ignore
  for (let i = 0; i < raw.length; i++) {
    const w = Math.random() * 2 - 1
    if (color === 'white') raw[i] = w
    else if (color === 'pink') {
      // Paul Kellet's pink noise filter
      b0 = 0.99886 * b0 + w * 0.0555179
      b1 = 0.99332 * b1 + w * 0.0750759
      b2 = 0.969 * b2 + w * 0.153852
      b3 = 0.8665 * b3 + w * 0.3104856
      b4 = 0.55 * b4 + w * 0.5329522
      b5 = -0.7616 * b5 - w * 0.016898
      raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
      b6 = w * 0.115926
    } else {
      // brown: leaky integration of white noise
      last = (last + 0.02 * w) / 1.02
      raw[i] = last * 3.5
    }
  }
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  d.set(raw.subarray(0, len))
  // Equal-power crossfade: the extra tail fades out over the head as the head fades in.
  for (let i = 0; i < fade; i++) {
    const x = i / fade
    d[i] = raw[i] * Math.sin((x * Math.PI) / 2) + raw[len + i] * Math.cos((x * Math.PI) / 2)
  }
  return buf
}

/** Gain envelope: quick fade in (no clicks), exponential fade out. */
function envelope(ctx: BaseAudioContext, t: number, peak: number, attack: number, decay: number) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(Math.max(peak, 0.0002), t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
  return g
}

function panner(ctx: BaseAudioContext, pan: number, dest: AudioNode) {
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
  const { ctx, keys: bus } = g
  switch (x.v) {
    case 'thock': {
      const out = panner(ctx, x.pan, bus)
      const f = humanize(x.hz)
      const osc = ctx.createOscillator()
      osc.frequency.setValueAtTime(f, t)
      osc.frequency.exponentialRampToValueAtTime(x.endHz * (f / x.hz), t + 0.03)
      const decay = x.decay ?? 0.07
      const env = envelope(ctx, t, x.level, 0.003, decay)
      osc.connect(env).connect(out)
      run(osc, t, t + decay + 0.02)
      if (debug.click === 'off') return
      if (debug.click === 'tick') {
        // a tiny pure tick, above the background's 1.2 kHz ceiling
        const tick = ctx.createOscillator()
        tick.frequency.value = 2400
        tick.connect(envelope(ctx, t, x.level * 0.06, 0.0005, 0.006)).connect(out)
        run(tick, t, t + 0.012)
        return
      }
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
      const out = panner(ctx, x.pan, bus)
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
        .connect(bus)
      run(osc, t, t + 0.15)
      return
    }
    case 'kick': {
      const osc = ctx.createOscillator()
      osc.frequency.setValueAtTime(120, t)
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.12)
      osc.connect(envelope(ctx, t, x.level, 0.002, 0.28)).connect(bus)
      run(osc, t, t + 0.32)
      return
    }
    case 'metal': {
      const out = panner(ctx, x.pan, bus)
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
        .connect(bus)
      run(n, t, t + 0.12)
      return
    }
    case 'tone': {
      const osc = ctx.createOscillator()
      osc.frequency.value = x.hz
      osc.connect(envelope(ctx, t, x.level, 0.003, x.dur)).connect(bus)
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
      lp.connect(bus)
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

/** Play a recipe now, or at an exact context time (for the click track). Pass a graph to render offline. */
export function play(voices: Voice[], at?: number, g: Graph | null = null) {
  if (!g) {
    g = ensureAudio()
    if (!g || live?.state !== 'running') return
  }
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
  live = null
  active = 0
}
