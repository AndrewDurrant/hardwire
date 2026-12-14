<script setup lang="ts">
import { computed, onUnmounted, useTemplateRef, watch } from 'vue'
import type { Mode, Settings } from '@/types'
import { useProgressStore } from '@/stores/progress'
import { useRunStore } from '@/stores/run'
import { DISPLAY_ONLY, KEYBOARD_OPTION, MODE_OPTIONS } from '@/data/options'
import { nextLesson } from '@/lib/analysis'
import { usePageTyping } from '@/composables/useTypingInput'
import OptionBar from '@/components/OptionBar.vue'
import SoundPanel from '@/components/SoundPanel.vue'
import RunIntro from '@/components/RunIntro.vue'
import RunHud from '@/components/RunHud.vue'
import TypingStage from '@/components/TypingStage.vue'
import FingerGuide from '@/components/FingerGuide.vue'
import LessonGrid from '@/components/LessonGrid.vue'

const props = defineProps<{ mode: Mode }>()
const progress = useProgressStore()
const run = useRunStore()
const stage = useTemplateRef<InstanceType<typeof TypingStage>>('stage')

watch(
  () => props.mode,
  (m) => run.newRound(m),
  { immediate: true },
)
onUnmounted(() => run.stop())

const groups = computed(() => [...MODE_OPTIONS[props.mode], KEYBOARD_OPTION])
const focusStage = () => stage.value?.focus()

function onOption(key: keyof Settings, value: Settings[keyof Settings]) {
  progress.setSettings({ [key]: value })
  if (DISPLAY_ONLY.has(key)) focusStage()
  else run.newRound()
}

function pickLesson(i: number) {
  progress.pickLesson(i)
  run.newRound()
  stage.value?.el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

usePageTyping(focusStage)
</script>

<template>
  <main class="wrap pt-4 pb-7">
    <OptionBar :groups="groups" :settings="progress.settings" @change="onOption" />
    <SoundPanel v-if="progress.settings.sound" />
    <RunIntro />
    <RunHud />
    <TypingStage ref="stage" />
    <FingerGuide v-if="progress.settings.kb" />
    <LessonGrid
      v-if="mode === 'learn'"
      :stars="progress.profile.lessons"
      :current="run.meta.lesson"
      :next="nextLesson(progress.profile.lessons)"
      @pick="pickLesson"
    />
  </main>
</template>
