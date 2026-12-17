import { computed, onScopeDispose, watch } from 'vue'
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
  const click = new ClickTrack((t, accent) => emit({ type: 'beat', accent }, t))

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
      click.stop()
      return
    }
    if (!on.value) return
    if (e.type === 'start' && s.value.click) click.start(tempo())
    if (e.type === 'finish') click.stop()
    if (e.type === 'countdown' && !s.value.cdTick) return
    const ev = fromRunEvent(e, words)
    if (!ev) return
    if (ev.type === 'miss' && !s.value.missSnd) return
    if (ev.type === 'space') words++
    if (ev.type === 'space' || ev.type === 'enter') wordStart = true
    if (ev.type === 'hit') {
      if (wordStart && s.value.accent) ev.first = true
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
      if (!on.value || !s.value.click) click.stop()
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
    click.stop()
    stopAmbient()
  })

  return { on, toggle, tempo }
})
