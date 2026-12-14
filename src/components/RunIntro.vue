<script setup lang="ts">
import { computed } from 'vue'
import { useRunStore } from '@/stores/run'
import { useProgressStore } from '@/stores/progress'
import { LESSONS, lessonTarget } from '@/data/lessons'
import { LANGS } from '@/data/code'

const run = useRunStore()
const progress = useProgressStore()
const lesson = computed(() => (run.meta.lesson != null ? { L: LESSONS[run.meta.lesson], i: run.meta.lesson } : null))
</script>

<template>
  <div v-if="lesson" class="intro">
    <div class="flex gap-1.5">
      <kbd
        v-for="c in lesson.L.x ? [lesson.L.k] : [...lesson.L.k]"
        :key="c"
        class="border border-b-[3px] border-line border-b-y bg-pan2 px-2.5 py-2 font-mono text-xl leading-none font-semibold"
        >{{ c.toUpperCase() }}</kbd
      >
    </div>
    <b class="text-[17px]">{{ lesson.L.n }}</b>
    <p class="m-0 flex-[1_1_300px] text-[15px] text-mute">
      {{ lesson.L.tip }} Target: {{ lessonTarget(lesson.i) }} wpm.
    </p>
  </div>
  <div v-else-if="run.code && run.meta.lang" class="intro">
    <b class="text-[17px]">{{ LANGS[run.meta.lang] }} · {{ run.meta.name }}</b>
    <p class="m-0 flex-[1_1_300px] text-[15px] text-mute">
      Enter types a newline{{
        progress.settings.indent
          ? '; leading indentation is skipped for you'
          : '; type the indentation with Tab or spaces'
      }}. Esc loads the next snippet.
    </p>
  </div>
</template>

<style scoped>
@reference '../main.css';
.intro {
  @apply mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 border border-line bg-pan px-4 py-3;
}
</style>
