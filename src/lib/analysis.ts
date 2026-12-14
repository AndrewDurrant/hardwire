import type { BigramStat, KeyStat, Profile, Session, Stroke } from '@/types'
import { LESSONS } from '@/data/lessons'
import { avg, dayKey } from './util'

export interface KeyInfo {
  c: string
  n: number
  /** miss rate 0–1 */
  miss: number
  /** mean ms per correct hit, 0 if too few samples */
  ms: number
  /** how much slower than the median key, as a fraction */
  slow: number
  score: number
}

export function keyInfo(keys: Record<string, KeyStat>): KeyInfo[] {
  const ks = Object.entries(keys).filter(([, s]) => s.n >= 10)
  const lat = ks
    .filter(([, s]) => s.h >= 6)
    .map(([, s]) => s.t / s.h)
    .sort((a, b) => a - b)
  const med = lat.length ? lat[lat.length >> 1] : 0
  return ks.map(([c, s]) => {
    const ms = s.h >= 6 ? s.t / s.h : 0
    const slow = med && ms ? (ms - med) / med : 0
    return { c, n: s.n, miss: s.m / s.n, ms, slow, score: (s.m / s.n) * 100 + Math.max(0, slow) * 12 }
  })
}

export const weakKeys = (keys: Record<string, KeyStat>, n: number) =>
  keyInfo(keys)
    .filter((k) => k.c !== ' ' && (k.miss > 0.06 || k.slow > 0.35))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((k) => k.c)

export const slowBigrams = (bi: Record<string, BigramStat>, n: number) =>
  Object.entries(bi)
    .filter(([, s]) => s.h >= 5)
    .map(([k, s]) => ({ k, ms: s.t / s.h }))
    .sort((a, b) => b.ms - a.ms)
    .slice(0, n)

/** Sampling weight per key: misses count most, slowness a little. */
export function keyWeights(keys: Record<string, KeyStat>) {
  const w: Record<string, number> = {}
  for (const k of keyInfo(keys)) w[k.c] = 1 + 8 * k.miss + 2 * Math.max(0, k.slow)
  return w
}

export const TIERS: readonly [minWpm: number, name: string][] = [
  [0, 'Neon novice'],
  [20, 'Street runner'],
  [35, 'Netrunner'],
  [50, 'Ghost'],
  [70, 'Daemon'],
]

export function recentWpm(sessions: readonly Session[]): number | null {
  const r = sessions.filter((s) => s.m === 'test' || s.m === 'practice').slice(-5)
  return r.length ? avg(r.map((s) => s.wpm)) : null
}

export function tierIdx(sessions: readonly Session[]) {
  const w = recentWpm(sessions)
  if (w == null) return 0
  let i = 0
  TIERS.forEach(([min], j) => {
    if (w >= min) i = j
  })
  return i
}

export function nextLesson(lessons: Profile['lessons']): number | null {
  for (let i = 0; i < LESSONS.length; i++) if (!((lessons[i] ?? 0) >= 1)) return i
  return null
}

export function streak(sessions: readonly Session[], today = new Date()) {
  const days = new Set(sessions.map((s) => dayKey(s.t)))
  const d = new Date(today)
  let n = 0
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1)
  while (days.has(dayKey(d))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

/**
 * Fold a run's keystrokes into the long-term key and bigram stats.
 * Counters halve past a cap so recent practice outweighs old habits.
 */
export function mergeLog(p: Pick<Profile, 'keys' | 'bi'>, log: readonly Stroke[]) {
  for (const [exp, ok, dt, prev] of log) {
    if (exp === '\n' || exp === '\t') continue
    const k = exp.toLowerCase() === exp.toUpperCase() ? exp : exp.toLowerCase()
    const s = (p.keys[k] ??= { n: 0, m: 0, h: 0, t: 0 })
    s.n++
    if (!ok) s.m++
    if (ok && dt > 30 && dt < 2500) {
      s.h++
      s.t += dt
      if (/[a-z]/i.test(prev) && /[a-z]/i.test(exp)) {
        const b = (p.bi[(prev + exp).toLowerCase()] ??= { h: 0, t: 0 })
        b.h++
        b.t += dt
        if (b.h > 200) {
          b.h /= 2
          b.t /= 2
        }
      }
    }
    if (s.n > 400) {
      s.n /= 2
      s.m /= 2
      s.h /= 2
      s.t /= 2
    }
  }
  const bk = Object.keys(p.bi)
  if (bk.length > 500)
    bk
      .sort((a, b) => p.bi[a].h - p.bi[b].h)
      .slice(0, bk.length - 500)
      .forEach((k) => delete p.bi[k])
}
