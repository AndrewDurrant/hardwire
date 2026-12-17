import { describe, expect, it } from 'vitest'
import { FINGER_MIDI, clickBpm, fingerPan, hz } from '@/audio/notes'
import { fromRunEvent, recipe, type SoundEvent } from '@/audio/palettes'
import type { SoundStyle } from '@/types'

describe('notes', () => {
  it('uses standard tuning', () => {
    expect(hz(69)).toBe(440)
    expect(hz(57)).toBeCloseTo(220)
    expect(hz(74)).toBeCloseTo(587.33, 1)
  })
  it('rises left pinky to right pinky', () => {
    const order = ['lp', 'lr', 'lm', 'li', 'ri', 'rm', 'rr', 'rp'] as const
    const notes = order.map((f) => FINGER_MIDI[f])
    expect([...notes].sort((a, b) => a - b)).toEqual(notes)
    expect(fingerPan('lp')).toBeLessThan(0)
    expect(fingerPan('rp')).toBeGreaterThan(0)
    expect(fingerPan('th')).toBe(0)
  })
  it('maps typing speed to click tempo, two keystrokes per beat', () => {
    expect(clickBpm(40)).toBe(100)
    expect(clickBpm(50)).toBe(125)
    expect(clickBpm(40, 1.1)).toBe(110)
    expect(clickBpm(5)).toBe(60)
    expect(clickBpm(200)).toBe(180)
  })
})

describe('fromRunEvent', () => {
  it('turns keys into hits, spaces, enters and misses', () => {
    const key = (expected: string, ok = true, rejected = false) => ({
      type: 'key' as const,
      expected,
      typed: expected,
      ok,
      rejected,
    })
    expect(fromRunEvent(key('a'), 0)).toEqual({ type: 'hit', ch: 'a' })
    expect(fromRunEvent(key(' '), 3)).toEqual({ type: 'space', word: 3 })
    expect(fromRunEvent(key('\n'), 0)).toEqual({ type: 'enter' })
    expect(fromRunEvent(key('a', false, true), 0)).toEqual({ type: 'miss', ch: 'a', rejected: true })
    expect(fromRunEvent({ type: 'start' }, 0)).toBeNull()
  })
  it('stays quiet for runs too short to count', () => {
    const result = {} as never
    expect(fromRunEvent({ type: 'finish', result, verdict: null, kept: false }, 0)).toBeNull()
    expect(fromRunEvent({ type: 'finish', result, verdict: null, kept: true }, 0)).toEqual({
      type: 'finish',
      pass: null,
      stars: 0,
    })
  })
})

describe('recipe', () => {
  const styles: SoundStyle[] = ['soft', 'melodic', 'machine']
  const events: SoundEvent[] = [
    { type: 'hit', ch: 'a' },
    { type: 'miss', ch: 'a', rejected: false },
    { type: 'space', word: 0 },
    { type: 'enter' },
    { type: 'countdown', left: 3 },
    { type: 'finish', pass: true, stars: 2 },
    { type: 'finish', pass: false, stars: 0 },
    { type: 'tierUp' },
    { type: 'beat', accent: true },
    { type: 'toggleOn' },
  ]

  it('has a sound for every event in every style, at sane levels', () => {
    for (const st of styles)
      for (const e of events) {
        const r = recipe(st, e)
        expect(r.length, `${st} ${e.type}`).toBeGreaterThan(0)
        for (const v of r) expect(v.level).toBeLessThanOrEqual(1)
      }
  })

  it('keeps core tones out of the harsh range', () => {
    for (const st of styles)
      for (const e of events)
        for (const v of recipe(st, e)) if ('hz' in v) expect(v.hz, `${st} ${e.type}`).toBeLessThanOrEqual(1500)
  })

  it('melodic plays the note of the finger that types the key', () => {
    const [a] = recipe('melodic', { type: 'hit', ch: 'a' })
    const [p] = recipe('melodic', { type: 'hit', ch: 'P' })
    expect(a).toMatchObject({ v: 'pluck', pan: -0.3 })
    expect((a as { hz: number }).hz).toBeCloseTo(220)
    expect((p as { hz: number }).hz).toBeCloseTo(587.33, 1)
  })

  it('machine hits every fourth word harder (four on the floor)', () => {
    const lv = [0, 1, 2, 3].map((word) => (recipe('machine', { type: 'space', word })[0] as { level: number }).level)
    expect(lv[3]).toBeGreaterThan(lv[0])
    expect(new Set(lv.slice(0, 3)).size).toBe(1)
  })

  it('soft space is no louder than a letter, so it cannot mask the next word', () => {
    const [hit] = recipe('soft', { type: 'hit', ch: 'f' })
    const [space] = recipe('soft', { type: 'space', word: 0 })
    expect(space.level).toBeLessThanOrEqual(hit.level)
    expect((space as { decay?: number }).decay).toBeLessThan(0.07)
  })

  it('the first letter of a word is lifted about 1.5 dB in every style', () => {
    for (const style of ['soft', 'melodic', 'machine'] as const) {
      const [plain] = recipe(style, { type: 'hit', ch: 'f' }) as { level: number }[]
      const [first] = recipe(style, { type: 'hit', ch: 'f', first: true }) as { level: number }[]
      const db = 20 * Math.log10(first.level / plain.level)
      expect(db).toBeGreaterThan(1.2)
      expect(db).toBeLessThan(1.8)
    }
  })

  it('a lesson pass plays one more note per star', () => {
    const notes = (stars: number) =>
      (recipe('soft', { type: 'finish', pass: true, stars })[0] as { notes: number[] }).notes.length
    expect(notes(1)).toBe(2)
    expect(notes(3)).toBe(4)
  })
})

describe('noise loop', () => {
  it('wraps around without a jump at the seam', async () => {
    const { noiseBuffer } = await import('@/audio/engine')
    const ctx = {
      sampleRate: 8000,
      createBuffer: (_c: number, len: number) => {
        const d = new Float32Array(len)
        return { getChannelData: () => d }
      },
    } as unknown as BaseAudioContext
    for (const color of ['brown', 'pink'] as const) {
      const d = noiseBuffer(ctx, 2, color).getChannelData(0)
      let biggest = 0
      for (let i = 1; i < d.length; i++) biggest = Math.max(biggest, Math.abs(d[i] - d[i - 1]))
      const seam = Math.abs(d[0] - d[d.length - 1])
      expect(seam, color).toBeLessThanOrEqual(biggest)
    }
  })
})
