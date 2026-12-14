import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { Mode, Session, Stroke } from '@/types'
import type { Lang } from '@/data/code'
import { LESSONS, lessonTarget } from '@/data/lessons'
import { lessonText, nextSnippet, practiceText, testChunk } from '@/lib/textgen'
import { mergeLog, nextLesson } from '@/lib/analysis'
import type { Recommendation } from '@/lib/recommend'
import { rnd, round1 } from '@/lib/util'
import { useProgressStore } from './progress'

/** Per-character state. 'au' marks indentation that was auto-skipped. */
export type Mark = '' | 'ok' | 'bad' | 'ok au'

export interface RunMeta {
  lesson?: number
  lang?: Lang
  name?: string
}

export interface Verdict {
  pass: boolean
  stars: number
  text: string
}

/** The run in progress: target text, what's been typed, timing and the result. */
export const useRunStore = defineStore('run', () => {
  const progress = useProgressStore()

  const mode = ref<Mode>('learn')
  const target = ref('')
  const marks = ref<Mark[]>([])
  const pos = ref(0)
  const startedAt = ref(0)
  const now = ref(0)
  const total = ref(0)
  const errs = ref(0)
  const done = ref(false)
  const timed = ref(0)
  const strict = ref(false)
  const code = ref(false)
  const meta = ref<RunMeta>({})
  /** index briefly flashed after a rejected key in strict mode */
  const flash = ref(-1)
  const result = shallowRef<Session | null>(null)
  const verdict = shallowRef<Verdict | null>(null)
  const kept = ref(true)
  const nextUp = shallowRef<Recommendation | null>(null)
  /** bumps on every new text so views can reset scroll and focus */
  const round = ref(0)

  // Not reactive: written on every key, read only at the end.
  let log: Stroke[] = []
  let lastAt = 0
  let more: (() => string) | null = null
  let timer: ReturnType<typeof setInterval> | undefined
  let flashTimer: ReturnType<typeof setTimeout> | undefined

  const correct = computed(() => marks.value.reduce((n, m) => n + (m === 'ok' ? 1 : 0), 0))
  const autoCount = computed(() => marks.value.reduce((n, m) => n + (m === 'ok au' ? 1 : 0), 0))
  const elapsed = computed(() => (startedAt.value ? now.value - startedAt.value : 0))
  const wpm = computed(() => (elapsed.value > 1500 ? correct.value / 5 / (elapsed.value / 60000) : 0))
  const accuracy = computed(() => (total.value ? ((total.value - errs.value) / total.value) * 100 : 100))
  const progressPct = computed(() =>
    timed.value
      ? startedAt.value
        ? Math.min(100, elapsed.value / 10 / timed.value)
        : 0
      : target.value.length
        ? (pos.value / target.value.length) * 100
        : 0,
  )
  const nextChar = computed(() => (done.value ? undefined : target.value[pos.value]))

  function stop() {
    clearInterval(timer)
    timer = undefined
  }

  function load(text: string) {
    target.value = text
    marks.value = Array<Mark>(text.length).fill('')
  }

  function newRound(m: Mode = mode.value) {
    stop()
    mode.value = m
    const p = progress.profile
    const st = p.set
    pos.value = 0
    startedAt.value = 0
    now.value = 0
    total.value = 0
    errs.value = 0
    done.value = false
    timed.value = 0
    strict.value = false
    code.value = false
    meta.value = {}
    flash.value = -1
    result.value = null
    verdict.value = null
    nextUp.value = null
    log = []
    lastAt = 0
    more = null
    round.value++

    if (m === 'learn') {
      const i = p.cur ?? nextLesson(p.lessons) ?? LESSONS.length - 1
      load(lessonText(i))
      strict.value = !!st.lStrict
      meta.value = { lesson: i }
    } else if (m === 'practice') {
      load(practiceText(p, progress.sessions))
      strict.value = !!st.prStrict
    } else if (m === 'test') {
      const chunk = () => testChunk(st.tSrc, st.tExt)
      load(chunk() + ' ' + chunk())
      timed.value = st.tDur
      more = chunk
    } else {
      const sn = nextSnippet(p, st.lang)
      progress.saveProfile()
      load(sn.c)
      code.value = true
      strict.value = !!st.cStrict
      meta.value = { lang: sn.lang, name: sn.n }
    }
  }

  function autoIndent() {
    while (pos.value < target.value.length && /[ \t]/.test(target.value[pos.value])) {
      marks.value[pos.value] = 'ok au'
      pos.value++
    }
  }

  function tick() {
    now.value = performance.now()
    if (timed.value && startedAt.value && now.value - startedAt.value >= timed.value * 1000) finish()
  }

  /** Feed one typed character. Returns whether it matched. */
  function type(c: string): boolean | undefined {
    if (done.value) return
    const t = performance.now()
    if (!startedAt.value) {
      startedAt.value = t
      timer = setInterval(tick, 200)
    }
    now.value = t
    const i = pos.value
    if (i >= target.value.length) return
    const exp = target.value[i]
    const ok = c === exp
    const dt = lastAt ? t - lastAt : 0
    lastAt = t
    total.value++
    if (!ok) errs.value++
    log.push([exp, ok, dt, i > 0 ? target.value[i - 1] : ''])

    if (ok || !strict.value) {
      marks.value[i] = ok ? 'ok' : 'bad'
      pos.value++
      if (code.value && progress.profile.set.indent && exp === '\n') autoIndent()
    } else {
      flash.value = i
      clearTimeout(flashTimer)
      flashTimer = setTimeout(() => (flash.value = -1), 160)
    }

    if (more && target.value.length - pos.value < 90) {
      const add = ' ' + more()
      target.value += add
      marks.value.push(...Array<Mark>(add.length).fill(''))
    }
    if (pos.value >= target.value.length && !timed.value) finish()
    return ok
  }

  /** Tab in code mode: type a tab, or up to four spaces of indentation. */
  function typeTab() {
    if (!code.value) return
    const ex = target.value[pos.value]
    if (ex === ' ') {
      for (let n = 0; n < 4 && target.value[pos.value] === ' '; n++) type(' ')
    } else type('\t')
  }

  function back(word = false) {
    if (done.value || strict.value || !pos.value) return
    const pop = () => {
      while (pos.value && marks.value[pos.value - 1] === 'ok au') marks.value[--pos.value] = ''
      if (pos.value) marks.value[--pos.value] = ''
    }
    pop()
    if (word) while (pos.value && !/\s/.test(target.value[pos.value - 1])) pop()
  }

  function finish() {
    if (done.value) return
    done.value = true
    stop()
    const end = performance.now()
    now.value = end
    let ms = end - startedAt.value
    if (timed.value) ms = Math.min(ms, timed.value * 1000)
    ms = Math.max(ms, 1000)
    const typed = pos.value - autoCount.value
    const min = ms / 60000
    const p = progress.profile

    const missed: Record<string, number> = {}
    for (const [e, ok] of log)
      if (!ok) {
        const k = e === ' ' ? 'space' : e === '\n' ? 'enter' : e
        missed[k] = (missed[k] ?? 0) + 1
      }

    const s: Session = {
      id: 's' + Date.now().toString(36) + rnd(1e4),
      t: Date.now(),
      m: mode.value,
      sub: '',
      wpm: Math.round(correct.value / 5 / min),
      raw: Math.round(typed / 5 / min),
      acc: round1(total.value ? ((total.value - errs.value) / total.value) * 100 : 0),
      dur: Math.round(ms / 1000),
      n: typed,
      e: errs.value,
      miss: Object.entries(missed)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map((x) => x[0]),
    }

    let v: Verdict | null = null
    if (mode.value === 'learn') {
      const i = meta.value.lesson!
      const tg = lessonTarget(i)
      s.sub = 'L' + i
      const stars = s.acc >= 94 && s.wpm >= tg ? (s.acc >= 98 && s.wpm >= tg + 8 ? 3 : s.acc >= 97 ? 2 : 1) : 0
      if (stars > (p.lessons[i] ?? 0)) p.lessons[i] = stars
      v = stars
        ? { pass: true, stars, text: 'Lesson passed' }
        : { pass: false, stars: 0, text: `Not yet: need 94% and ${tg} wpm` }
      if (stars && p.cur === i) p.cur = null
    } else if (mode.value === 'test') s.sub = p.set.tSrc + ' ' + timed.value + 's'
    else if (mode.value === 'code') s.sub = meta.value.lang!
    else s.sub = p.set.prFocus

    kept.value = typed >= 10
    if (kept.value) {
      mergeLog(p, log)
      progress.addSession(s)
    } else progress.saveProfile()

    result.value = s
    verdict.value = v
    nextUp.value = progress.recommendation
  }

  return {
    mode,
    target,
    marks,
    pos,
    done,
    timed,
    strict,
    code,
    meta,
    flash,
    result,
    verdict,
    kept,
    nextUp,
    round,
    startedAt,
    elapsed,
    wpm,
    accuracy,
    progressPct,
    nextChar,
    newRound,
    type,
    typeTab,
    back,
    finish,
    stop,
  }
})
