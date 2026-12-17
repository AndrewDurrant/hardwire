import type { SoundStyle } from '@/types'
import { FINGER, keyFor } from '@/data/keyboard'
import type { RunEvent } from '@/stores/run'
import { FINGER_MIDI, MINOR_9, PENTATONIC_LOW, fingerPan, hz } from './notes'

/** Something the player should hear, independent of how it sounds. */
export type SoundEvent =
  | { type: 'hit'; ch: string; first?: boolean }
  | { type: 'miss'; ch: string; rejected: boolean }
  | { type: 'space'; word: number }
  | { type: 'enter' }
  | { type: 'countdown'; left: number }
  | { type: 'finish'; pass: boolean | null; stars: number }
  | { type: 'tierUp' }
  | { type: 'beat'; accent: boolean }
  | { type: 'toggleOn' }

/** A synth recipe. Levels are 0–1 before master volume. */
export type Voice =
  | { v: 'thock'; hz: number; endHz: number; level: number; pan: number; decay?: number }
  | { v: 'pluck'; hz: number; level: number; pan: number; muffle?: boolean }
  | { v: 'bump'; hz: number; level: number }
  | { v: 'kick'; level: number }
  | { v: 'metal'; hz: number; level: number; pan: number }
  | { v: 'thud'; level: number }
  | { v: 'tone'; hz: number; level: number; dur: number }
  | { v: 'chord'; notes: number[]; level: number; arp: number; dur: number; sweep?: boolean; delay?: number }

/** Map a run event to a sound event. `word` counts completed words this run. */
export function fromRunEvent(e: RunEvent, word: number): SoundEvent | null {
  switch (e.type) {
    case 'key':
      if (!e.ok) return { type: 'miss', ch: e.expected, rejected: e.rejected }
      if (e.expected === ' ') return { type: 'space', word }
      if (e.expected === '\n') return { type: 'enter' }
      return { type: 'hit', ch: e.expected }
    case 'countdown':
      return { type: 'countdown', left: e.left }
    case 'finish':
      return e.kept || e.verdict
        ? { type: 'finish', pass: e.verdict?.pass ?? null, stars: e.verdict?.stars ?? 0 }
        : null
    default:
      return null
  }
}

/** The first letter of a word plays about 1.5 dB louder, a small downbeat for each word. */
export const WORD_ACCENT = 1.19

const fingerOf = (ch: string) => FINGER[keyFor(ch).k] ?? 'th'

function finish(e: { pass: boolean | null; stars: number }, sweep = false): Voice[] {
  if (e.pass === false) return [{ v: 'chord', notes: [64, 60], level: 0.3, arp: 0.18, dur: 0.9 }]
  if (e.pass && e.stars)
    return [{ v: 'chord', notes: [57, 64, 69, 76].slice(0, e.stars + 1), level: 0.32, arp: 0.12, dur: 1.4, sweep }]
  return [{ v: 'chord', notes: MINOR_9, level: 0.3, arp: 0.06, dur: 1.6, sweep }]
}

const shared = (e: SoundEvent): Voice[] | null => {
  switch (e.type) {
    case 'countdown':
      return [{ v: 'tone', hz: 880, level: 0.14, dur: 0.05 }]
    case 'beat':
      return [{ v: 'tone', hz: e.accent ? 660 : 880, level: e.accent ? 0.2 : 0.13, dur: 0.04 }]
    case 'tierUp':
      return [{ v: 'chord', notes: [45, 57, 64, 67, 71, 74], level: 0.28, arp: 0.05, dur: 2.4, sweep: true, delay: 1 }]
    default:
      return null
  }
}

/** The sounds for one event in one style. Pure: the engine adds the tiny pitch variation. */
export function recipe(style: SoundStyle, e: SoundEvent): Voice[] {
  const common = shared(e)
  if (common) return common
  const lift = e.type === 'hit' && e.first ? WORD_ACCENT : 1

  if (style === 'melodic') {
    switch (e.type) {
      case 'hit': {
        const f = fingerOf(e.ch)
        return [{ v: 'pluck', hz: hz(FINGER_MIDI[f]), level: 0.4 * lift, pan: fingerPan(f) }]
      }
      case 'miss': {
        const f = fingerOf(e.ch)
        return [{ v: 'pluck', hz: hz(FINGER_MIDI[f]), level: e.rejected ? 0.2 : 0.3, pan: fingerPan(f), muffle: true }]
      }
      case 'space':
        return [{ v: 'pluck', hz: hz(PENTATONIC_LOW[e.word % PENTATONIC_LOW.length]), level: 0.35, pan: 0 }]
      case 'enter':
        return [{ v: 'pluck', hz: hz(45), level: 0.35, pan: 0 }]
      case 'finish':
        return finish(e)
      case 'toggleOn':
        return [{ v: 'pluck', hz: hz(69), level: 0.35, pan: 0 }]
    }
  }

  if (style === 'machine') {
    switch (e.type) {
      case 'hit': {
        const f = fingerOf(e.ch)
        return [{ v: 'metal', hz: 700, level: 0.22 * lift, pan: fingerPan(f) }]
      }
      case 'miss':
        return [{ v: 'thud', level: e.rejected ? 0.28 : 0.4 }]
      case 'space':
        // four on the floor: every fourth word lands harder
        return [{ v: 'kick', level: e.word % 4 === 3 ? 0.65 : 0.45 }]
      case 'enter':
        return [{ v: 'kick', level: 0.45 }]
      case 'finish':
        return [{ v: 'kick', level: 0.65 }, ...finish(e, true)]
      case 'toggleOn':
        return [{ v: 'kick', level: 0.45 }]
    }
  }

  // soft
  switch (e.type) {
    case 'hit':
      return [{ v: 'thock', hz: 220, endHz: 160, level: 0.5 * lift, pan: fingerPan(fingerOf(e.ch)) }]
    case 'miss':
      return [{ v: 'bump', hz: 147, level: e.rejected ? 0.3 : 0.45 }]
    case 'space':
      // Space is set apart by pitch, not loudness, and ends quickly: a louder space masks the
      // first letter of the next word (forward masking).
      return [{ v: 'thock', hz: 190, endHz: 130, level: 0.4, pan: 0, decay: 0.05 }]
    case 'enter':
      return [{ v: 'thock', hz: 180, endHz: 120, level: 0.4, pan: 0, decay: 0.05 }]
    case 'finish':
      return finish(e)
    case 'toggleOn':
      return [{ v: 'thock', hz: 220, endHz: 160, level: 0.5, pan: 0 }]
  }
  return []
}
