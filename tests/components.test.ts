import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useProgressStore } from '@/stores/progress'
import { useRunStore } from '@/stores/run'
import { _resetConnection, clearAll } from '@/lib/db'
import TrainView from '@/views/TrainView.vue'
import OptionBar from '@/components/OptionBar.vue'
import AppHeader from '@/components/AppHeader.vue'
import { MODE_OPTIONS } from '@/data/options'
import { DEFAULT_SETTINGS } from '@/types'

async function mountTrain(mode: 'learn' | 'practice' | 'test' | 'code') {
  const pinia = createPinia()
  setActivePinia(pinia)
  await useProgressStore().load()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/:mode(learn|practice|test|code)', component: TrainView, props: true },
      { path: '/stats', component: { template: '<div />' } },
    ],
  })
  await router.push('/' + mode)
  await router.isReady()
  const App = { template: '<RouterView />' }
  const w = mount(App, { global: { plugins: [pinia, router] }, attachTo: document.body })
  await flushPromises()
  return { w, run: useRunStore(), progress: useProgressStore() }
}

/** Fire the same events a browser sends for a typed character. */
async function typeInto(ta: HTMLTextAreaElement, text: string) {
  for (const c of text) {
    ta.dispatchEvent(new InputEvent('beforeinput', { data: c, inputType: 'insertText', cancelable: true }))
  }
  await flushPromises()
}

beforeEach(async () => {
  _resetConnection()
  await clearAll()
})

describe('OptionBar', () => {
  it('marks the current value pressed and emits changes', async () => {
    const w = mount(OptionBar, { props: { groups: MODE_OPTIONS.test, settings: DEFAULT_SETTINGS } })
    const pressed = w.findAll('[aria-pressed="true"]').map((b) => b.text())
    expect(pressed).toEqual(['30s', 'Common words', 'None'])
    await w
      .findAll('button')
      .find((b) => b.text() === '60s')!
      .trigger('click')
    expect(w.emitted('change')![0]).toEqual(['tDur', 60])
  })
})

describe('TrainView', () => {
  it('colours typed characters and moves the cursor', async () => {
    const { w, run } = await mountTrain('practice')
    const ta = w.find('textarea').element
    const first = run.target.slice(0, 3)
    await typeInto(ta, first[0] + '#')
    const spans = w.findAll('.txt span')
    expect(spans[0].classes()).toContain('ok')
    expect(spans[1].classes()).toContain(first[1] === '#' ? 'ok' : 'bad')
    expect(spans[2].classes()).toContain('cur')
    w.unmount()
  })

  it('shows results when the text is done and Enter goes to next up', async () => {
    const { w, run } = await mountTrain('practice')
    const ta = w.find('textarea').element
    await typeInto(ta, run.target)
    expect(w.text()).toContain('words per minute')
    ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }))
    await flushPromises()
    expect(w.text()).not.toContain('words per minute')
    w.unmount()
  })

  it('restarts the run when an option changes, but not for display-only options', async () => {
    const { w, run } = await mountTrain('test')
    const before = run.round
    await w
      .findAll('button')
      .find((b) => b.text() === '15s')!
      .trigger('click')
    expect(run.round).toBe(before + 1)
    expect(run.timed).toBe(15)
    await w
      .findAll('button')
      .find((b) => b.text() === 'Hide')!
      .trigger('click')
    expect(run.round).toBe(before + 1)
    expect(w.find('.legend, [class*="f-lp"]').exists()).toBe(false)
    w.unmount()
  })

  it('picking a lesson card loads that lesson', async () => {
    const { w, run } = await mountTrain('learn')
    await w.findAll('section button')[5].trigger('click')
    expect(run.meta.lesson).toBe(5)
    expect(w.text()).toContain('Top row: E I')
    w.unmount()
  })
})

describe('AppHeader', () => {
  it('glitches the tier name one second after a tier-up, and announces it', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const progress = useProgressStore()
    await progress.load()
    const session = (wpm: number, id: number) => ({
      id: String(id),
      t: id,
      m: 'test' as const,
      sub: '30s',
      wpm,
      raw: wpm,
      acc: 98,
      dur: 30,
      n: 100,
      e: 2,
      miss: [],
    })
    progress.sessions.push(session(25, 1)) // Street runner
    vi.useFakeTimers()
    const w = mount(AppHeader, { global: { plugins: [pinia], stubs: { RouterLink: true, SoundToggle: true } } })
    const tier = () => w.find('.tier')
    expect(tier().text()).toBe('Street runner')

    progress.sessions.splice(0, 1, session(40, 2)) // Netrunner
    await w.vm.$nextTick()
    expect(tier().classes()).not.toContain('glitch')
    vi.advanceTimersByTime(1000)
    await w.vm.$nextTick()
    expect(tier().classes()).toContain('glitch')
    expect(tier().text()).toBe('Netrunner')
    expect(w.find('[role=status]').text()).toBe('New tier: Netrunner')
    vi.advanceTimersByTime(700)
    await w.vm.$nextTick()
    expect(tier().classes()).not.toContain('glitch')
    vi.useRealTimers()
    w.unmount()
  })
})
