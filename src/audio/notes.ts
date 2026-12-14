import type { Finger } from '@/data/keyboard'

/** MIDI note number → frequency, standard tuning (A4 = 440 Hz). */
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/**
 * A minor pentatonic across the eight fingers, left pinky lowest to right pinky highest:
 * A3 C4 D4 E4 | G4 A4 C5 D5. Any mix of pentatonic notes is consonant, so nothing typed can clash.
 * Thumbs (space) sit an octave below on A2.
 */
export const FINGER_MIDI: Record<Finger, number> = {
  lp: 57,
  lr: 60,
  lm: 62,
  li: 64,
  ri: 67,
  rm: 69,
  rr: 72,
  rp: 74,
  th: 45,
}

/** A minor pentatonic, one octave from A2, for the slow pattern that steps up on each word. */
export const PENTATONIC_LOW = [45, 48, 50, 52, 55]

/** Left hand slightly left, right hand slightly right, thumbs centred. */
export const fingerPan = (f: Finger) => (f === 'th' ? 0 : f.startsWith('l') ? -0.3 : 0.3)

/** A minor 9 (A C E G B): finish chord. */
export const MINOR_9 = [57, 60, 64, 67, 71]

/**
 * Click-track tempo from a typing speed. Two keystrokes per beat:
 * 5 characters per word × wpm ÷ 2 = 2.5 × wpm. 40 wpm → 100 BPM, 50 wpm → 125 BPM (techno tempo).
 */
export const clickBpm = (wpm: number, adj = 1) => Math.min(180, Math.max(60, Math.round(wpm * 2.5 * adj)))
