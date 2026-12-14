<script setup lang="ts">
import { computed } from 'vue'
import { useProgressStore } from '@/stores/progress'
import { TIERS } from '@/lib/analysis'
import { avg } from '@/lib/util'
import SoundToggle from './SoundToggle.vue'

const progress = useProgressStore()

const NAV = [
  ['/learn', 'Learn'],
  ['/practice', 'Practice'],
  ['/test', 'Test'],
  ['/code', 'Code'],
  ['/stats', 'Stats'],
] as const

const level = computed(() => {
  const w = progress.recent
  if (w == null) return null
  const ti = progress.tier
  const acc = avg(progress.sessions.slice(-5).map((s) => s.acc))
  const [lo, name] = TIERS[ti]
  const next = TIERS[ti + 1]
  return {
    text: `${name} · ${Math.round(w)} wpm at ${Math.round(acc)}% lately`,
    pct: next ? Math.min(100, ((w - lo) / (next[0] - lo)) * 100) : 100,
    label: next ? `${Math.max(1, Math.ceil(next[0] - w))} wpm to ${next[1]}` : 'Top tier',
  }
})
</script>

<template>
  <header class="clip-header bg-y text-y-ink">
    <div class="wrap flex flex-wrap items-end justify-between gap-x-7 gap-y-3.5 pt-5">
      <div class="pb-4">
        <h1 class="m-0 text-[clamp(32px,5vw,50px)] leading-[1.05] font-bold tracking-tight">Hardwire</h1>
        <p class="mt-0.5 text-xs font-bold tracking-[0.18em] uppercase">Four on the floor, every day</p>
        <p class="mt-2 text-[15px] font-medium">
          {{ level ? level.text : 'Unranked. Take the calibration run to set your level.' }}
        </p>
        <div v-if="level" class="mt-2 flex items-center gap-2.5 text-sm font-semibold">
          <i class="block h-2 w-40 bg-y-ink/20"
            ><b class="block h-full bg-y-ink" :style="{ width: level.pct + '%' }"
          /></i>
          <span>{{ level.label }}</span>
        </div>
      </div>
      <div class="flex items-end gap-1 pr-4.5">
        <nav class="flex flex-wrap gap-0.5" aria-label="Modes">
          <RouterLink
            v-for="[to, label] in NAV"
            :key="to"
            :to="to"
            class="min-h-[46px] px-4 pt-2.5 pb-3.5 text-base font-bold hover:bg-y-ink/10 aria-[current=page]:clip-tab aria-[current=page]:bg-y-ink aria-[current=page]:text-y"
          >
            {{ label }}
          </RouterLink>
        </nav>
        <SoundToggle class="mb-0.5" />
      </div>
    </div>
  </header>
</template>
