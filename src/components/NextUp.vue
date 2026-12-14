<script setup lang="ts">
import { useProgressStore } from '@/stores/progress'
import { useGo } from '@/composables/useGo'

const progress = useProgressStore()
const go = useGo()
</script>

<template>
  <section class="mt-4.5" aria-live="polite">
    <div class="wrap flex flex-wrap items-center gap-x-4.5 gap-y-2.5">
      <span class="text-[15px] font-bold text-c">Next up</span>
      <span class="text-lg font-bold">{{ progress.recommendation.title }}</span>
      <span class="flex-[1_1_320px] text-[15px] text-mute">{{ progress.recommendation.why }}</span>
      <button class="btn btn-pri" @click="go(progress.recommendation.action)">Start</button>
    </div>
  </section>
</template>
