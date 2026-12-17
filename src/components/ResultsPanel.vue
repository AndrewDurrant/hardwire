<script setup lang="ts">
import type { Session } from '@/types'
import type { Recommendation } from '@/lib/recommend'
import type { Verdict } from '@/stores/run'
import { fmtTime } from '@/lib/util'
import { useCountUp } from '@/composables/useCountUp'

const props = defineProps<{ s: Session; verdict: Verdict | null; kept: boolean; next: Recommendation | null }>()
defineEmits<{ again: []; next: [] }>()

/*
 * The reveal, in time with the finish sound: the panel fades in, the speed counts up,
 * the details rise in one after another, and each star lands on its note of the finish
 * chord (the chord plays one note every 120 ms, the stars on notes 2–4).
 * Under reduced motion everything is simply there.
 */
const wpm = useCountUp(props.s.wpm)
const STAR_MS = 120
const delay = (ms: number) => ({ '--d': ms + 'ms' })
</script>

<template>
  <div
    class="results absolute inset-0 flex flex-wrap content-center gap-x-8 gap-y-3 overflow-auto bg-bg/96 px-[clamp(16px,3vw,32px)] py-5"
  >
    <div>
      <b class="block text-[clamp(56px,9vw,96px)] leading-[.9] font-bold text-y tabular-nums" aria-hidden="true">{{
        wpm
      }}</b>
      <span class="sr-only">{{ s.wpm }}</span>
      <span class="text-mute">words per minute</span>
    </div>
    <dl class="m-0 grid grid-cols-[repeat(2,auto)] gap-x-4 gap-y-0.5 self-center">
      <dt class="rise text-mute" :style="delay(150)">Accuracy</dt>
      <dd class="rise font-bold tabular-nums" :style="delay(150)">{{ s.acc }}%</dd>
      <dt class="rise text-mute" :style="delay(200)">Raw speed</dt>
      <dd class="rise font-bold tabular-nums" :style="delay(200)">{{ s.raw }} wpm</dd>
      <dt class="rise text-mute" :style="delay(250)">Time</dt>
      <dd class="rise font-bold tabular-nums" :style="delay(250)">{{ fmtTime(s.dur) }}</dd>
      <dt class="rise text-mute" :style="delay(300)">Mistakes</dt>
      <dd class="rise font-bold tabular-nums" :style="delay(300)">{{ s.e }}</dd>
      <template v-if="s.miss.length">
        <dt class="rise text-mute" :style="delay(350)">Missed most</dt>
        <dd class="rise font-bold" :style="delay(350)">{{ s.miss.join(' ') }}</dd>
      </template>
    </dl>
    <div class="flex flex-[1_1_280px] flex-col gap-2.5 self-center">
      <p v-if="verdict" class="text-lg font-bold" :class="verdict.pass ? 'text-g' : 'text-m'">
        {{ verdict.text }}
        <span v-if="verdict.pass" class="whitespace-nowrap" :aria-label="`${verdict.stars} of 3 stars`"
          ><span v-for="i in 3" :key="i" class="star" :style="delay(i * STAR_MS)" aria-hidden="true">{{
            i <= verdict.stars ? '★' : '☆'
          }}</span></span
        >
      </p>
      <p v-if="!kept" class="text-lg font-bold text-m">Too short to count</p>
      <p v-if="next" class="rise m-0 text-[15px] text-mute" :style="delay(250)">
        Next up: <b class="text-ink">{{ next.title }}</b>. {{ next.why }}
      </p>
      <div class="rise flex flex-wrap gap-2" :style="delay(350)">
        <button class="btn" @click.stop="$emit('again')">Again (Esc)</button>
        <button class="btn btn-pri" @click.stop="$emit('next')">Next up (Enter)</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Entrances only: transform and opacity, ease-out, all done within about 700 ms. */
.results {
  animation: fade 0.2s ease-out both;
}
.rise {
  animation: rise 0.32s cubic-bezier(0.2, 0, 0, 1) both;
  animation-delay: var(--d, 0ms);
}
.star {
  display: inline-block;
  animation: pop 0.34s cubic-bezier(0.34, 1.4, 0.64, 1) both;
  animation-delay: var(--d, 0ms);
}
@keyframes fade {
  from {
    opacity: 0;
  }
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
@keyframes pop {
  from {
    opacity: 0;
    transform: scale(0.4);
  }
}
</style>
