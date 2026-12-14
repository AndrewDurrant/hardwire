import type { Extras, Profile, Session } from '@/types'
import { WORDS, PROSE } from '@/data/words'
import { LESSONS } from '@/data/lessons'
import { CODE, type Lang } from '@/data/code'
import { keyWeights, slowBigrams, tierIdx } from './analysis'
import { capitalize, pick, rnd } from './util'

/** Add capitals and/or punctuation to a word list. */
export function decorate(ws: string[], ext: Extras): string {
  if (ext === 'none') return ws.join(' ')
  let cap = true
  return ws
    .map((w) => {
      if (ext === 'caps') return Math.random() < 0.22 ? capitalize(w) : w
      if (cap || Math.random() < 0.06) w = capitalize(w)
      cap = false
      const r = Math.random()
      if (r < 0.09) {
        w += '.'
        cap = true
      } else if (r < 0.16) w += ','
      else if (r < 0.18) {
        w += '?'
        cap = true
      } else if (r < 0.19) {
        w += '!'
        cap = true
      } else if (r < 0.21) w = '"' + w + '"'
      else if (r < 0.22) w = '(' + w + ')'
      else if (r < 0.235) w += ';'
      else if (r < 0.25) w += ':'
      else if (r < 0.27) w = 1 + rnd(999) + ' ' + w
      return w
    })
    .join(' ')
}

function pseudo(chars: string[], fresh: string[]) {
  let s = ''
  const len = 2 + rnd(4)
  for (let i = 0; i < len; i++) s += Math.random() < 0.5 ? pick(fresh) : pick(chars)
  return s
}

const SYMBOL_BITS = [
  'fn(x)',
  'arr[i]',
  '{ a, b }',
  'a = b',
  'x <= y',
  'a >= b',
  'map[k]',
  'f(a, b)',
  '() => {}',
  '[1, 2, 3]',
  '<div>',
  '</div>',
  'obj{}',
  'ok == true',
  'x != y',
  'if (a) {',
  '}',
  'list[0]',
  '<T>',
  'a + b',
  '(x)',
  '{}',
  '[]',
  '<a>',
]
const CONTRACTIONS = ["don't", "it's", "can't", "I'm", "we're", "isn't", "you'll"]

/**
 * Letter lessons use only keys learned so far: real words where the pool is
 * big enough, pseudo-words weighted toward the new keys otherwise.
 */
export function lessonText(i: number): string {
  const L = LESSONS[i]
  const out: string[] = []
  let len = 0
  const push = (w: string) => {
    out.push(w)
    len += w.length + 1
  }
  if (!L.x) {
    const known = [
      ...LESSONS.slice(0, i + 1)
        .map((l) => l.k)
        .join(''),
    ]
    const allowed = new Set(known)
    const fresh = [...L.k]
    const pool = WORDS.filter((w) => [...w].every((c) => allowed.has(c)))
    const hot = pool.filter((w) => fresh.some((c) => w.includes(c)))
    for (const c of fresh) push(c + c + c)
    while (len < 170) {
      if (pool.length >= 8 && Math.random() < 0.6) push(hot.length && Math.random() < 0.6 ? pick(hot) : pick(pool))
      else
        push(
          pseudo(
            known.filter((c) => /[a-z]/.test(c) || Math.random() < 0.3),
            fresh,
          ),
        )
    }
    return out.join(' ')
  }
  const w = () => pick(WORDS)
  while (len < 180) {
    if (L.x === 'caps') push(Math.random() < 0.55 ? capitalize(w()) : w())
    else if (L.x === 'punc') {
      const a = w()
      push(
        [a + '?', a + '!', a + ':', "'" + a + "'", '"' + a + '"', a + '-' + w(), pick(CONTRACTIONS), a + ',', a][
          rnd(9)
        ],
      )
    } else if (L.x === 'num')
      push(Math.random() < 0.5 ? String(rnd(10000)) : Math.random() < 0.5 ? w() : String(1990 + rnd(40)))
    else push(pick(SYMBOL_BITS) + ' ' + w())
  }
  return out.join(' ')
}

function roulette(scored: [string, number][]) {
  const total = scored.reduce((a, b) => a + b[1], 0)
  let r = Math.random() * total
  for (const [w, v] of scored) {
    r -= v
    if (r <= 0) return w
  }
  return scored[0][0]
}

/** Adaptive practice: words weighted toward weak keys, plus slow letter pairs. */
export function practiceText(p: Profile, sessions: readonly Session[]): string {
  const st = p.set
  const n = st.prLen
  const ext: Extras =
    st.prExt === 'auto' ? (['none', 'caps', 'all', 'all', 'all'] as const)[tierIdx(sessions)] : st.prExt
  const ws: string[] = []
  if (st.prFocus === 'weak') {
    const wt = keyWeights(p.keys)
    const scored: [string, number][] = WORDS.filter((w) => w.length > 1).map((w) => [
      w,
      ([...w].reduce((a, c) => a + (wt[c] ?? 1.2), 0) / w.length) ** 3,
    ])
    const pairs = slowBigrams(p.bi, 5).map((b) => b.k)
    for (let i = 0; i < n; i++) {
      if (pairs.length && Math.random() < 0.22) {
        const b = pick(pairs)
        const cand = WORDS.filter((w) => w.includes(b))
        if (cand.length) {
          ws.push(pick(cand))
          continue
        }
      }
      ws.push(roulette(scored))
    }
  } else for (let i = 0; i < n; i++) ws.push(pick(WORDS))
  return decorate(ws, ext)
}

let proseQueue: string[] = []

/** One chunk of test text; timed tests keep asking for more. */
export function testChunk(src: 'words' | 'prose', ext: Extras): string {
  if (src === 'prose') {
    if (!proseQueue.length) proseQueue = [...PROSE].sort(() => Math.random() - 0.5)
    let t = proseQueue.pop()!
    if (ext === 'none')
      t = t
        .toLowerCase()
        .replace(/[^a-z ]/g, '')
        .replace(/ +/g, ' ')
    else if (ext === 'caps') t = t.replace(/[^A-Za-z ]/g, '').replace(/ +/g, ' ')
    return t
  }
  const ws: string[] = []
  for (let i = 0; i < 40; i++) ws.push(pick(WORDS))
  return decorate(ws, ext)
}

/** Index of the snippet after `current` for a language, wrapping around. */
export function nextSnippetIndex(lang: Lang, current: number | undefined) {
  return ((current ?? -1) + 1) % CODE[lang].length
}
