import { describe, expect, it } from 'vitest'
import { keyInfo, mergeLog, nextLesson, streak, tierIdx, weakKeys } from '@/lib/analysis'
import { lessonText, practiceText, testChunk } from '@/lib/textgen'
import { recommend } from '@/lib/recommend'
import { keyFor, fingerHint } from '@/data/keyboard'
import { LESSONS } from '@/data/lessons'
import { emptyProfile, type Session, type Stroke } from '@/types'

const sess = (o: Partial<Session> = {}): Session => ({
  id: Math.random().toString(36), t: Date.now(), m: 'test', sub: '', wpm: 40, raw: 42, acc: 97, dur: 30, n: 100, e: 3, miss: [], ...o,
})

describe('keyboard', () => {
  it('maps shifted characters to their key and the opposite Shift', () => {
    expect(keyFor('A')).toEqual({ k: 'a', shift: true })
    expect(keyFor('{')).toEqual({ k: '[', shift: true })
    expect(fingerHint('A')).toMatchObject({ key: 'a', shiftKey: 'rs', finger: 'lp' })
    expect(fingerHint('?')).toMatchObject({ key: '/', shiftKey: 'ls', finger: 'rp' })
    expect(fingerHint(' ')).toMatchObject({ key: 'space', name: 'Space', finger: 'th' })
  })
})

describe('lesson text', () => {
  it('uses only keys learned so far', () => {
    for (let i = 0; i < 15; i++) {
      const allowed = new Set([...LESSONS.slice(0, i + 1).map((l) => l.k).join(''), ' '])
      const t = lessonText(i)
      expect(t.length).toBeGreaterThanOrEqual(169)
      for (const c of t) expect(allowed.has(c), `lesson ${i} char ${c}`).toBe(true)
    }
  })
  it('opens with drills of the new keys', () => {
    expect(lessonText(0).startsWith('fff jjj')).toBe(true)
  })
})

describe('text generation', () => {
  it('strips punctuation from prose when extras are off', () => {
    for (let i = 0; i < 12; i++) expect(testChunk('prose', 'none')).toMatch(/^[a-z ]+$/)
  })
  it('practice text has the requested length', () => {
    const p = emptyProfile()
    p.set.prExt = 'none'
    expect(practiceText(p, []).split(' ')).toHaveLength(25)
  })
})

describe('analysis', () => {
  it('folds strokes into key and bigram stats', () => {
    const p = emptyProfile()
    const log: Stroke[] = [['h', true, 120, ''], ['e', true, 150, 'h'], ['y', false, 200, 'e'], ['\n', true, 90, 'y']]
    mergeLog(p, log)
    expect(p.keys.e).toEqual({ n: 1, m: 0, h: 1, t: 150 })
    expect(p.keys.y).toEqual({ n: 1, m: 1, h: 0, t: 0 })
    expect(p.keys['\n']).toBeUndefined()
    expect(p.bi.he).toEqual({ h: 1, t: 150 })
  })
  it('flags keys that are missed often', () => {
    const keys = { a: { n: 50, m: 10, h: 40, t: 8000 }, s: { n: 50, m: 0, h: 50, t: 9000 } }
    expect(keyInfo(keys)).toHaveLength(2)
    expect(weakKeys(keys, 4)).toEqual(['a'])
  })
  it('finds the next unpassed lesson', () => {
    expect(nextLesson({})).toBe(0)
    expect(nextLesson({ 0: 3, 1: 1 })).toBe(2)
  })
  it('tiers by recent test and practice speed', () => {
    expect(tierIdx([])).toBe(0)
    expect(tierIdx([sess({ wpm: 55 })])).toBe(3)
  })
  it('counts a streak through yesterday', () => {
    const today = new Date(2026, 11, 13, 12)
    const day = (d: number) => sess({ t: new Date(2026, 11, d, 9).getTime() })
    expect(streak([day(11), day(12)], today)).toBe(2)
    expect(streak([day(10), day(12), day(13)], today)).toBe(2)
  })
})

describe('recommend', () => {
  it('starts with calibration', () => {
    expect(recommend(emptyProfile(), []).title).toBe('Calibration run')
  })
  it('asks for accuracy when recent runs are sloppy', () => {
    const s = [sess(), sess({ m: 'practice', acc: 85 }), sess({ m: 'practice', acc: 88 })]
    expect(recommend(emptyProfile(), s).title).toBe('Accuracy drill')
  })
  it('points to the lesson path for a slow typist', () => {
    const r = recommend(emptyProfile(), [sess({ wpm: 25 })])
    expect(r.action).toEqual({ mode: 'learn', lesson: 0 })
  })
  it('asks for a checkpoint after several runs without a test', () => {
    const s = [sess(), ...Array.from({ length: 6 }, () => sess({ m: 'practice' }))]
    expect(recommend(emptyProfile(), s).title).toBe('Checkpoint test')
  })
})
