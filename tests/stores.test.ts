import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useProgressStore } from '@/stores/progress'
import { useRunStore } from '@/stores/run'
import { _resetConnection, clearAll } from '@/lib/db'

const flush = () => new Promise((r) => setTimeout(r, 20))

beforeEach(async () => {
  setActivePinia(createPinia())
  _resetConnection()
  await clearAll()
})

describe('run engine', () => {
  it('scores a clean practice run and records it', async () => {
    const progress = useProgressStore()
    await progress.load()
    const run = useRunStore()
    progress.setSettings({ prExt: 'none' })
    run.newRound('practice')
    const text = run.target
    let t = 0
    vi.spyOn(performance, 'now').mockImplementation(() => (t += 100))
    for (const c of text) run.type(c)
    vi.restoreAllMocks()
    expect(run.done).toBe(true)
    expect(run.result!.acc).toBe(100)
    expect(run.result!.e).toBe(0)
    // 100 ms per char → 600 chars/min → 120 wpm
    expect(run.result!.wpm).toBe(120)
    expect(progress.sessions).toHaveLength(1)
    expect(Object.keys(progress.profile.keys).length).toBeGreaterThan(3)
  })

  it('in strict mode, a wrong key does not advance', async () => {
    const progress = useProgressStore()
    await progress.load()
    progress.setSettings({ prStrict: 1 })
    const run = useRunStore()
    run.newRound('practice')
    const first = run.target[0]
    run.type(first === 'x' ? 'y' : 'x')
    expect(run.pos).toBe(0)
    expect(run.flash).toBe(0)
    run.type(first)
    expect(run.pos).toBe(1)
    expect(run.accuracy).toBe(50)
  })

  it('backspace undoes marks, and skipped indentation with them', async () => {
    const progress = useProgressStore()
    await progress.load()
    progress.setSettings({ lang: 'go' })
    const run = useRunStore()
    run.newRound('code')
    const nl = run.target.indexOf('\n\t')
    for (const c of run.target.slice(0, nl + 1)) run.type(c)
    expect(run.marks[nl + 1]).toBe('ok au')
    const at = run.pos
    run.back()
    expect(run.pos).toBe(nl)
    expect(run.marks[nl + 1]).toBe('')
    expect(at).toBeGreaterThan(nl + 1)
  })

  it('timed tests keep appending text', async () => {
    const progress = useProgressStore()
    await progress.load()
    const run = useRunStore()
    run.newRound('test')
    const len = run.target.length
    for (let i = 0; i < len - 50; i++) run.type(run.target[i])
    expect(run.target.length).toBeGreaterThan(len)
    expect(run.marks.length).toBe(run.target.length)
    run.stop()
  })
})

describe('run events', () => {
  it('emits start, key, and finish in order', async () => {
    const progress = useProgressStore()
    await progress.load()
    progress.setSettings({ prExt: 'none', prStrict: 1 })
    const run = useRunStore()
    run.newRound('practice')
    const events: string[] = []
    const typed: string[] = []
    const off = run.onEvent((e) => {
      events.push(e.type === 'key' ? `key:${e.ok ? 'ok' : e.rejected ? 'rej' : 'bad'}` : e.type)
      if (e.type === 'key') typed.push(e.typed)
    })
    run.type('#')
    for (const c of run.target) run.type(c)
    off()
    expect(events[0]).toBe('start')
    expect(events[1]).toBe('key:rej')
    expect(typed[0]).toBe('#') // the key actually pressed, so the keyboard can flash it
    expect(events.at(-1)).toBe('finish')
    expect(events.filter((e) => e === 'key:ok')).toHaveLength(run.target.length)
  })

  it('pins and completes lessons through actions', async () => {
    const progress = useProgressStore()
    await progress.load()
    progress.pickLesson(4)
    const run = useRunStore()
    run.newRound('learn')
    expect(run.meta.lesson).toBe(4)
    progress.completeLesson(4, 2)
    expect(progress.profile.lessons[4]).toBe(2)
    expect(progress.profile.cur).toBeNull()
    progress.completeLesson(4, 1)
    expect(progress.profile.lessons[4]).toBe(2)
  })

  it('cycles code snippets per language', async () => {
    const progress = useProgressStore()
    await progress.load()
    const a = progress.takeSnippet('py')
    const b = progress.takeSnippet('py')
    expect(a.n).not.toBe(b.n)
    expect(progress.profile.ci.py).toBe(1)
  })
})

describe('persistence', () => {
  it('saves sessions and profile to IndexedDB and loads them back', async () => {
    const a = useProgressStore()
    await a.load()
    a.setSettings({ tDur: 60 })
    a.completeLesson(0, 2)
    a.recordRun({ id: 's1', t: 1, m: 'test', sub: '', wpm: 40, raw: 41, acc: 98, dur: 30, n: 100, e: 2, miss: [] }, [])
    await flush()

    setActivePinia(createPinia())
    const b = useProgressStore()
    await b.load()
    expect(b.sessions.map((s) => s.id)).toEqual(['s1'])
    expect(b.profile.set.tDur).toBe(60)
    expect(b.profile.lessons[0]).toBe(2)
  })

  it('imports an export, skipping runs it already has', async () => {
    const p = useProgressStore()
    await p.load()
    const s = { id: 'x', t: 5, m: 'test' as const, sub: '', wpm: 30, raw: 30, acc: 95, dur: 30, n: 80, e: 4, miss: [] }
    const data = { P: { ...p.exportData().P, lessons: { 3: 1 } }, S: [s] }
    expect(p.importData(data)).toBe(1)
    expect(p.importData(data)).toBe(0)
    expect(p.profile.lessons[3]).toBe(1)
    expect(() => p.importData({ nope: 1 })).toThrow()
  })

  it('reset clears runs but keeps settings', async () => {
    const p = useProgressStore()
    await p.load()
    p.setSettings({ lang: 'py' })
    p.recordRun({ id: 'y', t: 5, m: 'test', sub: '', wpm: 30, raw: 30, acc: 95, dur: 30, n: 80, e: 4, miss: [] }, [])
    await p.reset()
    setActivePinia(createPinia())
    const q = useProgressStore()
    await q.load()
    expect(q.sessions).toHaveLength(0)
    expect(q.profile.set.lang).toBe('py')
  })
})
