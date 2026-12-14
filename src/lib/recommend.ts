import type { Mode, Profile, Session, Settings } from '@/types'
import { LESSONS, lessonTarget } from '@/data/lessons'
import { LANGS, type Lang } from '@/data/code'
import { nextLesson, tierIdx, weakKeys } from './analysis'
import { avg, round1 } from './util'

export interface Action {
  mode: Mode
  settings?: Partial<Settings>
  lesson?: number
}

export interface Recommendation {
  title: string
  why: string
  action: Action
}

const DAY = 864e5

/** Decide what to do next from recent runs. Order matters: first match wins. */
export function recommend(p: Profile, sessions: readonly Session[], now = Date.now()): Recommendation {
  const last5 = sessions.slice(-5)
  const tests = sessions.filter((s) => s.m === 'test')

  if (!tests.length)
    return {
      title: 'Calibration run',
      why: 'A 30-second test on common words sets your baseline so suggestions fit your level.',
      action: { mode: 'test', settings: { tDur: 30, tSrc: 'words', tExt: 'none' } },
    }

  const acc = avg(last5.map((s) => s.acc))
  if (last5.length >= 3 && acc < 92) {
    const wk = weakKeys(p.keys, 4)
    return {
      title: 'Accuracy drill',
      why: `Your last ${last5.length} runs averaged ${round1(acc)}% accuracy. Slow down until you are above 95%; speed follows accuracy.${wk.length ? ' Focus keys: ' + wk.map((c) => c.toUpperCase()).join(' ') + '.' : ''}`,
      action: { mode: 'practice', settings: { prStrict: 1, prFocus: 'weak', prExt: 'none' } },
    }
  }

  const lastTest = tests[tests.length - 1]
  const since = sessions.length - 1 - sessions.lastIndexOf(lastTest)
  if (since >= 6 || now - lastTest.t > 3 * DAY)
    return {
      title: 'Checkpoint test',
      why: `${since} runs since your last test. A 60-second test shows whether the practice is moving your real speed.`,
      action: { mode: 'test', settings: { tDur: 60, tSrc: 'prose', tExt: tierIdx(sessions) >= 2 ? 'all' : 'caps' } },
    }

  const nl = nextLesson(p.lessons)
  if (nl != null && tierIdx(sessions) < 3) {
    const L = LESSONS[nl]
    return {
      title: 'Lesson: ' + L.n,
      why: `${nl ? 'Next on the path' : 'Start the path'}: ${L.tip.split('.')[0]}. Pass at 94% and ${lessonTarget(nl)} wpm.`,
      action: { mode: 'learn', lesson: nl },
    }
  }

  const wk = weakKeys(p.keys, 4)
  if (wk.length)
    return {
      title: 'Weak key practice',
      why: `Your trickiest keys right now: ${wk.map((c) => (c === ' ' ? 'space' : c.toUpperCase())).join(' ')}. This run leans on words that use them.`,
      action: { mode: 'practice', settings: { prFocus: 'weak' } },
    }

  const lastCode = sessions.map((s) => s.m).lastIndexOf('code')
  if (sessions.length - 1 - lastCode >= 8) {
    const used: Record<Lang, number> = { vue: 0, ts: 0, go: 0, py: 0 }
    for (const s of sessions) if (s.m === 'code' && s.sub in used) used[s.sub as Lang]++
    const lang = (Object.keys(used) as Lang[]).sort((a, b) => used[a] - used[b])[0]
    return {
      title: 'Code warm-up: ' + LANGS[lang],
      why: 'Symbols and indentation keep your brackets and braces sharp, even if you write less code these days.',
      action: { mode: 'code', settings: { lang } },
    }
  }

  return {
    title: 'Prose sprint',
    why: 'Real sentences with capitals and punctuation, 60 seconds. Closest thing to everyday writing.',
    action: { mode: 'test', settings: { tDur: 60, tSrc: 'prose', tExt: 'all' } },
  }
}
