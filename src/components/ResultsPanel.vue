<script setup lang="ts">
import type { Session } from '@/types'
import type { Recommendation } from '@/lib/recommend'
import type { Verdict } from '@/stores/run'
import { fmtTime } from '@/lib/util'

defineProps<{ s: Session; verdict: Verdict | null; kept: boolean; next: Recommendation | null }>()
defineEmits<{ again: []; next: [] }>()
</script>

<template>
  <div
    class="absolute inset-0 flex flex-wrap content-center gap-x-8 gap-y-3 overflow-auto bg-bg/96 px-[clamp(16px,3vw,32px)] py-5"
  >
    <div>
      <b class="block text-[clamp(56px,9vw,96px)] leading-[.9] font-bold text-y">{{ s.wpm }}</b>
      <span class="text-mute">words per minute</span>
    </div>
    <dl class="m-0 grid grid-cols-[repeat(2,auto)] gap-x-4 gap-y-0.5 self-center">
      <dt class="text-mute">Accuracy</dt>
      <dd class="font-bold tabular-nums">{{ s.acc }}%</dd>
      <dt class="text-mute">Raw speed</dt>
      <dd class="font-bold tabular-nums">{{ s.raw }} wpm</dd>
      <dt class="text-mute">Time</dt>
      <dd class="font-bold tabular-nums">{{ fmtTime(s.dur) }}</dd>
      <dt class="text-mute">Mistakes</dt>
      <dd class="font-bold tabular-nums">{{ s.e }}</dd>
      <template v-if="s.miss.length">
        <dt class="text-mute">Missed most</dt>
        <dd class="font-bold">{{ s.miss.join(' ') }}</dd>
      </template>
    </dl>
    <div class="flex flex-[1_1_280px] flex-col gap-2.5 self-center">
      <p v-if="verdict" class="text-lg font-bold" :class="verdict.pass ? 'text-g' : 'text-m'">
        {{ verdict.text }}
        <template v-if="verdict.pass">{{ '★'.repeat(verdict.stars) + '☆'.repeat(3 - verdict.stars) }}</template>
      </p>
      <p v-if="!kept" class="text-lg font-bold text-m">Too short to count</p>
      <p v-if="next" class="m-0 text-[15px] text-mute">
        Next up: <b class="text-ink">{{ next.title }}</b>. {{ next.why }}
      </p>
      <div class="flex flex-wrap gap-2">
        <button class="btn" @click.stop="$emit('again')">Again (Esc)</button>
        <button class="btn btn-pri" @click.stop="$emit('next')">Next up (Enter)</button>
      </div>
    </div>
  </div>
</template>
