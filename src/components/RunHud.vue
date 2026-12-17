<script setup lang="ts">
import { computed } from 'vue'
import { useRunStore } from '@/stores/run'
import { fmtTime } from '@/lib/util'
import { useProgressStore } from '@/stores/progress'
import BeatLights from './BeatLights.vue'

const run = useRunStore()
const progress = useProgressStore()
const clicking = computed(() => !!progress.settings.sound && !!progress.settings.click)

const stats = computed(() => {
  const s = run.elapsed / 1000
  return [
    { v: Math.round(run.wpm), l: 'wpm' },
    { v: Math.round(run.accuracy), l: '% accuracy' },
    run.timed ? { v: fmtTime(Math.ceil(Math.max(0, run.timed - s))), l: 'left' } : { v: fmtTime(s), l: 'elapsed' },
  ]
})
</script>

<template>
  <div class="mb-2 flex flex-wrap items-baseline gap-x-7 gap-y-1.5">
    <div v-for="x in stats" :key="x.l" class="flex items-baseline gap-1.5">
      <b class="text-3xl leading-none font-bold text-y tabular-nums">{{ x.v }}</b>
      <span class="text-sm text-mute">{{ x.l }}</span>
    </div>
    <span class="ml-auto flex items-center gap-4 text-sm text-dim">
      <BeatLights v-if="clicking" />
      Esc for new text
    </span>
  </div>
</template>
