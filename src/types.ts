import type { Lang } from './data/code'

export type Mode = 'learn' | 'practice' | 'test' | 'code'
export type View = Mode | 'stats'
export const MODES: readonly Mode[] = ['learn', 'practice', 'test', 'code']

export type Extras = 'none' | 'caps' | 'all'

/** Field names match the original artifact so its JSON exports import cleanly. */
export interface Settings {
  lStrict: 0 | 1
  prFocus: 'weak' | 'all'
  prExt: 'auto' | Extras
  prLen: 25 | 50
  prStrict: 0 | 1
  tDur: 15 | 30 | 60 | 120
  tSrc: 'words' | 'prose'
  tExt: Extras
  lang: Lang
  indent: 0 | 1
  cStrict: 0 | 1
  kb: 0 | 1
}

export const DEFAULT_SETTINGS: Settings = {
  lStrict: 1,
  prFocus: 'weak',
  prExt: 'auto',
  prLen: 25,
  prStrict: 0,
  tDur: 30,
  tSrc: 'words',
  tExt: 'none',
  lang: 'vue',
  indent: 1,
  cStrict: 0,
  kb: 1,
}

/** Per-key counters. n: attempts, m: misses, h: timed hits, t: total ms of timed hits. */
export interface KeyStat {
  n: number
  m: number
  h: number
  t: number
}

export interface BigramStat {
  h: number
  t: number
}

export interface Profile {
  v: 1
  set: Settings
  /** lesson index → stars (0–3) */
  lessons: Record<number, number>
  keys: Record<string, KeyStat>
  bi: Record<string, BigramStat>
  /** lesson picked by hand; null means follow the path */
  cur: number | null
  /** next snippet index per language */
  ci: Partial<Record<Lang, number>>
}

export interface Session {
  id: string
  /** epoch ms */
  t: number
  m: Mode
  sub: string
  wpm: number
  raw: number
  acc: number
  /** seconds */
  dur: number
  /** characters typed */
  n: number
  /** mistakes */
  e: number
  miss: string[]
}

/** One keystroke: expected char, correct?, ms since previous key, previous target char. */
export type Stroke = [expected: string, ok: boolean, dt: number, prev: string]

export const emptyProfile = (set: Settings = DEFAULT_SETTINGS): Profile => ({
  v: 1,
  set: { ...set },
  lessons: {},
  keys: {},
  bi: {},
  cur: null,
  ci: {},
})
