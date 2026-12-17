import { computed, onScopeDispose, ref, watch } from 'vue'
import { createSharedComposable, useEventListener } from '@vueuse/core'
import { useProgressStore } from '@/stores/progress'
import { useRunStore } from '@/stores/run'
import { lessonTarget } from '@/data/lessons'
import { ensureAudio, getContext, play, setOutput, setVolume } from '@/audio/engine'
import { setAmbient, stopAmbient } from '@/audio/ambient'
import { ClickTrack } from '@/audio/clock'
import { clickBpm } from '@/audio/notes'
import { fromRunEvent, recipe, type SoundEvent } from '@/audio/palettes'

/**
 * Connects the typing engine to the audio engine. The run store knows nothing about sound:
 * this listens to its events and to settings. Shared, so App.vue, the header toggle and the
 * sound panel all get the same instance (one click track, one listener).
 */
export const useSound = createSharedComposable(function useSound() {
  const run = useRunStore()
  const progress = useProgressStore()
  const s = computed(() => progress.settings)
  const on = computed(() => !!s.value.sound)
  const unlocked = () => getContext()?.state === 'running'

  const emit = (e: SoundEvent, at?: number) => play(recipe(s.value.sStyle, e), at)
  const click = new ClickTrack((t, s) => {
    emit({ type: 'beat', accent: s === 0 }, t)
    showStep(t, s)
  })

  /**
   * The beat lights. Each beat is scheduled ahead on the audio clock; its light comes on at
   * that audio time plus the output latency, so you see it when you hear it.
   */
  const step = ref(-1)
  const lightTimers = new Set<ReturnType<typeof setTimeout>>()
  function showStep(t: number, s: number) {
    const ctx = getContext()
    if (!ctx) return
    const lag = ctx.outputLatency || ctx.baseLatency || 0
    const id = setTimeout(
      () => {
        lightTimers.delete(id)
        step.value = s
      },
      Math.max(0, (t - ctx.currentTime + lag) * 1000),
    )
    lightTimers.add(id)
  }
  function stopClick() {
    click.stop()
    lightTimers.forEach(clearTimeout)
    lightTimers.clear()
    step.value = -1
  }

  let words = 0
  /** true until the first correct letter of the current word */
  let wordStart = true

  const tempo = () => {
    const wpm =
      run.mode === 'learn' && run.meta.lesson != null ? lessonTarget(run.meta.lesson) : (progress.recent ?? 30)
    return clickBpm(wpm, s.value.clickAdj)
  }

  const off = run.onEvent((e) => {
    if (e.type === 'round') {
      words = 0
      wordStart = true
      stopClick()
      return
    }
    if (!on.value) return
    if (e.type === 'start' && s.value.click) click.start(tempo())
    if (e.type === 'finish') stopClick()
    if (e.type === 'countdown' && !s.value.cdTick) return
    const ev = fromRunEvent(e, words)
    if (!ev) return
    if (ev.type === 'miss' && !s.value.missSnd) return
    if (ev.type === 'space') words++
    if (ev.type === 'space' || ev.type === 'enter') wordStart = true
    if (ev.type === 'hit') {
      if (wordStart) ev.first = true
      wordStart = false
    }
    emit(ev)
  })

  // A new tier is worth a moment of celebration (after the finish chord).
  watch(
    () => progress.tier,
    (n, o) => {
      if (on.value && n > o) emit({ type: 'tierUp' })
    },
  )

  watch(() => s.value.vol, setVolume, { immediate: true })
  watch(on, (isOn) => setOutput(isOn), { immediate: true })

  const syncAmbient = () => {
    if (on.value && unlocked()) setAmbient(s.value.amb, s.value.ambVol)
    else stopAmbient()
  }
  watch(() => [on.value, s.value.amb, s.value.ambVol], syncAmbient)
  watch(
    () => [on.value, s.value.click],
    () => {
      if (!on.value || !s.value.click) stopClick()
    },
  )

  // Browsers keep audio locked until a user gesture. Wake it on the first one if sound is on.
  const wake = () => {
    if (!on.value || unlocked()) return
    ensureAudio()
    void getContext()?.resume().then(syncAmbient)
  }
  useEventListener(document, 'pointerdown', wake)
  useEventListener(document, 'keydown', wake)

  /** Turn sound on or off from a click (which also unlocks audio). */
  function toggle() {
    const next = on.value ? 0 : 1
    progress.setSettings({ sound: next })
    if (next) {
      ensureAudio()
      setOutput(true)
      void getContext()
        ?.resume()
        .then(() => {
          emit({ type: 'toggleOn' })
          syncAmbient()
        })
    }
  }

  onScopeDispose(() => {
    off()
    stopClick()
    stopAmbient()
  })

  return { on, toggle, tempo, step }
})
