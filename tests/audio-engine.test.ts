import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'

/**
 * A stand-in AudioContext: every node is a proxy that accepts any call or property,
 * and the calls we care about are recorded.
 */
const calls: string[] = []
function node(name: string): unknown {
  const target = function () {}
  return new Proxy(target, {
    get: (_t, prop) => {
      if (prop === 'connect') return (n: unknown) => n
      if (prop === 'start') return () => calls.push(`start:${name}`)
      if (prop === 'value') return 0
      return node(name)
    },
    set: () => true,
    apply: () => node(name),
  })
}
class FakeAudioContext {
  state = 'running'
  currentTime = 0
  sampleRate = 8000
  destination = node('destination')
  resume = () => Promise.resolve()
  createBuffer = (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) })
  constructor() {
    return new Proxy(this, {
      get: (t, prop: string) =>
        prop in t
          ? t[prop as keyof FakeAudioContext]
          : prop.startsWith('create')
            ? () => node(prop.slice(6))
            : undefined,
    })
  }
}

beforeEach(() => {
  calls.length = 0
  vi.stubGlobal('AudioContext', FakeAudioContext)
  setActivePinia(createPinia())
})
afterEach(async () => {
  vi.unstubAllGlobals()
  ;(await import('@/audio/engine'))._resetAudio()
})

describe('engine', () => {
  it('listening-test click switch: noise, pure tick or no click', async () => {
    const { debug, ensureAudio, play } = await import('@/audio/engine')
    const { recipe } = await import('@/audio/palettes')
    ensureAudio()
    const hit = () => {
      calls.length = 0
      play(recipe('soft', { type: 'hit', ch: 'a' }))
      return [...calls]
    }
    expect(hit()).toEqual(['start:Oscillator', 'start:BufferSource'])
    debug.click = 'tick'
    expect(hit()).toEqual(['start:Oscillator', 'start:Oscillator'])
    debug.click = 'off'
    expect(hit()).toEqual(['start:Oscillator'])
    debug.click = 'noise'
  })

  it('builds every voice without throwing', async () => {
    const { play } = await import('@/audio/engine')
    const { recipe } = await import('@/audio/palettes')
    for (const style of ['soft', 'melodic', 'machine'] as const)
      for (const e of [
        { type: 'hit', ch: 'a' },
        { type: 'miss', ch: 'a', rejected: false },
        { type: 'space', word: 3 },
        { type: 'finish', pass: true, stars: 3 },
        { type: 'tierUp' },
        { type: 'beat', accent: true },
      ] as const)
        play(recipe(style, e))
    expect(calls.filter((c) => c.startsWith('start')).length).toBeGreaterThan(20)
  })
})

describe('useSound', () => {
  it('stays silent while sound is off, and plays on keystrokes once on', async () => {
    const { useProgressStore } = await import('@/stores/progress')
    const { useRunStore } = await import('@/stores/run')
    const { useSound } = await import('@/composables/useSound')
    const progress = useProgressStore()
    progress.setSettings({ prExt: 'none' })
    const run = useRunStore()
    const scope = effectScope()
    const sound = scope.run(() => useSound())!
    run.newRound('practice')

    run.type(run.target[0])
    expect(calls).toHaveLength(0)

    sound.toggle()
    await nextTick()
    await Promise.resolve()
    const afterToggle = calls.length
    expect(afterToggle).toBeGreaterThan(0)
    run.type(run.target[1])
    expect(calls.length).toBeGreaterThan(afterToggle)

    progress.setSettings({ missSnd: 0 })
    const beforeMiss = calls.length
    run.type('#')
    expect(calls.length).toBe(beforeMiss)
    scope.stop()
  })
})
