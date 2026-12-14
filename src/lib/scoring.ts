import type { Mode, Session, Stroke } from '@/types'
import { rnd, round1 } from './util'

/** Stars for a lesson run: 94% and the target speed to pass, cleaner and faster for more. */
export function lessonStars(acc: number, wpm: number, target: number): number {
  if (acc < 94 || wpm < target) return 0
  if (acc >= 98 && wpm >= target + 8) return 3
  return acc >= 97 ? 2 : 1
}

export interface RunTotals {
  mode: Mode
  sub: string
  /** ms, already clamped to the test length */
  ms: number
  /** correctly typed characters (auto-indent excluded) */
  correct: number
  /** characters typed (auto-indent excluded) */
  typed: number
  /** keystrokes, including rejected ones */
  strokes: number
  errors: number
  log: readonly Stroke[]
}

/** Turn raw run counters into a stored Session. */
export function buildSession(r: RunTotals, now = Date.now()): Session {
  const ms = Math.max(r.ms, 1000)
  const min = ms / 60000
  const missed: Record<string, number> = {}
  for (const [e, ok] of r.log)
    if (!ok) {
      const k = e === ' ' ? 'space' : e === '\n' ? 'enter' : e
      missed[k] = (missed[k] ?? 0) + 1
    }
  return {
    id: 's' + now.toString(36) + rnd(1e4),
    t: now,
    m: r.mode,
    sub: r.sub,
    wpm: Math.round(r.correct / 5 / min),
    raw: Math.round(r.typed / 5 / min),
    acc: round1(r.strokes ? ((r.strokes - r.errors) / r.strokes) * 100 : 0),
    dur: Math.round(ms / 1000),
    n: r.typed,
    e: r.errors,
    miss: Object.entries(missed)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map((x) => x[0]),
  }
}
