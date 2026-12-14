<script setup lang="ts">
import { computed, onUnmounted, useTemplateRef, watch } from 'vue'
import { useEventListener } from '@vueuse/core'
import type { Mode, Settings } from '@/types'
import { useProgressStore } from '@/stores/progress'
import { useRunStore } from '@/stores/run'
import { LESSONS, lessonTarget } from '@/data/lessons'
import { LANGS } from '@/data/code'
import { FINGER_NAME, fingerHint } from '@/data/keyboard'
import { nextLesson } from '@/lib/analysis'
import { fmtTime } from '@/lib/util'
import OptionBar, { type OptionGroup } from '@/components/OptionBar.vue'
import TypingStage from '@/components/TypingStage.vue'
import KeyboardView from '@/components/KeyboardView.vue'
import LessonGrid from '@/components/LessonGrid.vue'

const props = defineProps<{ mode: Mode }>()
const progress = useProgressStore()
const run = useRunStore()
const stage = useTemplateRef<InstanceType<typeof TypingStage>>('stage')
const set = computed(() => progress.profile.set)

watch(() => props.mode, (m) => run.newRound(m), { immediate: true })
onUnmounted(() => run.stop())

const OPTIONS: Record<Mode, OptionGroup[]> = {
  learn: [{ key: 'lStrict', label: 'Mistakes', values: [[1, 'Must fix'], [0, 'Can fix']] }],
  practice: [
    { key: 'prFocus', label: 'Focus', values: [['weak', 'Weak keys'], ['all', 'Even mix']] },
    { key: 'prExt', label: 'Extras', values: [['auto', 'By level'], ['none', 'Letters'], ['caps', 'Capitals'], ['all', 'Caps + punctuation']] },
    { key: 'prLen', label: 'Length', values: [[25, '25 words'], [50, '50 words']] },
    { key: 'prStrict', label: 'Mistakes', values: [[0, 'Can fix'], [1, 'Must fix']] },
  ],
  test: [
    { key: 'tDur', label: 'Time', values: [[15, '15s'], [30, '30s'], [60, '60s'], [120, '2m']] },
    { key: 'tSrc', label: 'Text', values: [['words', 'Common words'], ['prose', 'Prose']] },
    { key: 'tExt', label: 'Extras', values: [['none', 'None'], ['caps', 'Capitals'], ['all', 'Caps + punctuation']] },
  ],
  code: [
    { key: 'lang', label: 'Language', values: [['vue', 'Vue'], ['ts', 'TypeScript'], ['go', 'Go'], ['py', 'Python']] },
    { key: 'indent', label: 'Indentation', values: [[1, 'Auto-skip'], [0, 'Type it']] },
    { key: 'cStrict', label: 'Mistakes', values: [[0, 'Can fix'], [1, 'Must fix']] },
  ],
}
const KB_OPTION: OptionGroup = { key: 'kb', label: 'Keyboard', values: [[1, 'Show'], [0, 'Hide']] }
const groups = computed(() => [...OPTIONS[props.mode], KB_OPTION])

function onOption(key: keyof Settings, value: Settings[keyof Settings]) {
  progress.setSettings({ [key]: value })
  if (key === 'kb') stage.value?.focus()
  else run.newRound()
}

const lesson = computed(() => (run.meta.lesson != null ? LESSONS[run.meta.lesson] : null))

const hint = computed(() => (run.nextChar == null ? null : fingerHint(run.nextChar)))

const time = computed(() => {
  const s = run.elapsed / 1000
  return run.timed ? { v: fmtTime(Math.ceil(Math.max(0, run.timed - s))), l: 'left' } : { v: fmtTime(s), l: 'elapsed' }
})

function pickLesson(i: number) {
  progress.profile.cur = i
  progress.saveProfile()
  run.newRound()
  stage.value?.el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

// Typing anywhere on the page goes to the stage.
useEventListener(document, 'keydown', (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null
  if (t?.closest?.('textarea,input,select,a,[contenteditable]')) return
  if (e.key === 'Escape') {
    stage.value?.focus()
    run.newRound()
    return
  }
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !(t?.closest('button') && e.key === ' ')) {
    e.preventDefault()
    stage.value?.focus()
    run.type(e.key)
  }
})
</script>

<template>
  <main class="wrap pt-4 pb-7">
    <OptionBar :groups="groups" :settings="set" @change="onOption" />

    <div v-if="lesson" class="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 border border-line bg-pan px-4 py-3">
      <div class="flex gap-1.5">
        <kbd
          v-for="c in lesson.x ? [lesson.k] : [...lesson.k]"
          :key="c"
          class="border border-b-[3px] border-line border-b-y bg-pan2 px-2.5 py-2 font-mono text-xl leading-none font-semibold"
          >{{ c.toUpperCase() }}</kbd
        >
      </div>
      <b class="text-[17px]">{{ lesson.n }}</b>
      <p class="m-0 flex-[1_1_300px] text-[15px] text-mute">{{ lesson.tip }} Target: {{ lessonTarget(run.meta.lesson!) }} wpm.</p>
    </div>
    <div v-else-if="run.code && run.meta.lang" class="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 border border-line bg-pan px-4 py-3">
      <b class="text-[17px]">{{ LANGS[run.meta.lang] }} · {{ run.meta.name }}</b>
      <p class="m-0 flex-[1_1_300px] text-[15px] text-mute">
        Enter types a newline{{
          set.indent ? '; leading indentation is skipped for you' : '; type the indentation with Tab or spaces'
        }}. Esc loads the next snippet.
      </p>
    </div>

    <div class="mb-2 flex flex-wrap items-baseline gap-x-7 gap-y-1.5" aria-live="off">
      <div class="flex items-baseline gap-1.5">
        <b class="text-3xl leading-none font-bold text-y tabular-nums">{{ Math.round(run.wpm) }}</b>
        <span class="text-sm text-mute">wpm</span>
      </div>
      <div class="flex items-baseline gap-1.5">
        <b class="text-3xl leading-none font-bold text-y tabular-nums">{{ Math.round(run.accuracy) }}</b>
        <span class="text-sm text-mute">% accuracy</span>
      </div>
      <div class="flex items-baseline gap-1.5">
        <b class="text-3xl leading-none font-bold text-y tabular-nums">{{ time.v }}</b>
        <span class="text-sm text-mute">{{ time.l }}</span>
      </div>
      <span class="ml-auto text-sm text-dim">Esc for new text</span>
    </div>

    <TypingStage ref="stage" />

    <template v-if="set.kb">
      <p class="mt-3 mb-2.5 min-h-[1.5em] text-[15px] text-mute">
        <template v-if="hint">
          Next: <b class="text-ink">{{ hint.name }}</b> with your {{ FINGER_NAME[hint.finger] }}
          <template v-if="hint.shiftKey">
            · hold <b class="text-ink">{{ hint.shiftKey === 'rs' ? 'right' : 'left' }} Shift</b> with the other pinky
          </template>
        </template>
      </p>
      <KeyboardView :active="hint ? [hint.key, hint.shiftKey] : []" />
      <div class="mt-2.5 flex flex-wrap justify-center gap-x-4.5 gap-y-1 text-sm text-mute">
        <span v-for="[f, label] in [['lp', 'Pinkies'], ['lr', 'Ring'], ['lm', 'Middle'], ['li', 'Index'], ['th', 'Thumbs']]" :key="f" :class="'f-' + f">
          <i class="mr-1.5 inline-block size-3 bg-(--fc) align-[-1px]" />{{ label }}
        </span>
      </div>
    </template>

    <LessonGrid
      v-if="mode === 'learn'"
      :stars="progress.profile.lessons"
      :current="run.meta.lesson"
      :next="nextLesson(progress.profile.lessons)"
      @pick="pickLesson"
    />
  </main>
</template>
