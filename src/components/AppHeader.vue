<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useProgressStore } from '@/stores/progress'
import { TIERS } from '@/lib/analysis'
import { avg } from '@/lib/util'
import SoundToggle from './SoundToggle.vue'
import { prefersReducedMotion } from '@/composables/useCountUp'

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
    name,
    text: ` · ${Math.round(w)} wpm at ${Math.round(acc)}% lately`,
    pct: next ? Math.min(100, ((w - lo) / (next[0] - lo)) * 100) : 100,
    label: next ? `${Math.max(1, Math.ceil(next[0] - w))} wpm to ${next[1]}` : 'Top tier',
  }
})

/**
 * Tier-up: one second after you cross into a new tier (with the tier-up chord, after the
 * results reveal), the name glitches for 0.7 s. Under reduced motion it is outlined instead.
 */
const GLITCH_DELAY = 1000
const glitch = ref(false)
const announce = ref('')
let timers: ReturnType<typeof setTimeout>[] = []
watch(
  () => progress.tier,
  (n, o) => {
    if (n <= o) return
    timers.forEach(clearTimeout)
    timers = [
      setTimeout(() => {
        glitch.value = true
        announce.value = `New tier: ${TIERS[n][1]}`
      }, GLITCH_DELAY),
      setTimeout(() => (glitch.value = false), GLITCH_DELAY + (prefersReducedMotion() ? 2000 : 700)),
    ]
  },
)
onBeforeUnmount(() => timers.forEach(clearTimeout))
</script>

<template>
  <header class="clip-header bg-y text-y-ink">
    <div class="wrap flex flex-wrap items-end justify-between gap-x-7 gap-y-3.5 pt-5">
      <div class="pb-4">
        <h1 class="m-0 text-[clamp(32px,5vw,50px)] leading-[1.05] font-bold tracking-tight">Hardwire</h1>
        <p class="mt-0.5 text-xs font-bold tracking-[0.18em] uppercase">Four on the floor, every day</p>
        <p class="mt-2 text-[15px] font-medium">
          <template v-if="level"
            ><span class="tier" :class="{ glitch }" :data-text="level.name">{{ level.name }}</span
            >{{ level.text }}</template
          >
          <template v-else>Unranked. Take the calibration run to set your level.</template>
        </p>
        <div v-if="level" class="mt-2 flex items-center gap-2.5 text-sm font-semibold">
          <i class="block h-2 w-40 bg-y-ink/20"
            ><b
              class="block h-full w-full origin-left bg-y-ink transition-transform duration-700 ease-out"
              :style="{ transform: `scaleX(${level.pct / 100})` }"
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
    <p class="sr-only" role="status">{{ announce }}</p>
  </header>
</template>

<style scoped>
/*
 * The glitch: the name flashes inverted twice, jolts, and tears into magenta and cyan
 * slices that jump sideways, then settles. 0.7 s, stepped (no easing) like a bad signal.
 */
.tier {
  position: relative;
  display: inline-block;
}
.tier.glitch {
  animation: jolt 0.7s steps(1, end) both;
}
.tier.glitch::before,
.tier.glitch::after {
  content: attr(data-text);
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.tier.glitch::before {
  color: var(--color-m);
  animation: slice-a 0.7s steps(1, end) both;
}
.tier.glitch::after {
  color: var(--color-c);
  animation: slice-b 0.7s steps(1, end) both;
}
@keyframes jolt {
  0% {
    transform: translate(4px, 0);
    background: var(--color-y-ink);
    box-shadow: 0 0 0 3px var(--color-y-ink);
    color: var(--color-y);
  }
  12% {
    transform: translate(-4px, 1px);
    background: none;
    box-shadow: none;
    color: inherit;
  }
  28% {
    transform: translate(2px, -1px);
    background: var(--color-y-ink);
    box-shadow: 0 0 0 3px var(--color-y-ink);
    color: var(--color-y);
  }
  40% {
    transform: translate(-2px, 0);
    background: none;
    box-shadow: none;
    color: inherit;
  }
  60%,
  100% {
    transform: none;
  }
}
@keyframes slice-a {
  0% {
    clip-path: inset(0 0 55% 0);
    transform: translate(-8px, 0);
  }
  12% {
    clip-path: inset(50% 0 0 0);
    transform: translate(7px, 0);
  }
  28% {
    clip-path: inset(20% 0 40% 0);
    transform: translate(-6px, 0);
  }
  42% {
    clip-path: inset(60% 0 0 0);
    transform: translate(9px, 0);
  }
  56% {
    clip-path: inset(0 0 65% 0);
    transform: translate(-3px, 0);
  }
  70%,
  100% {
    clip-path: inset(50% 0 50% 0);
    transform: none;
  }
}
@keyframes slice-b {
  0% {
    clip-path: inset(45% 0 0 0);
    transform: translate(8px, 0);
  }
  12% {
    clip-path: inset(0 0 60% 0);
    transform: translate(-7px, 0);
  }
  28% {
    clip-path: inset(55% 0 5% 0);
    transform: translate(6px, 0);
  }
  42% {
    clip-path: inset(10% 0 50% 0);
    transform: translate(-9px, 0);
  }
  56% {
    clip-path: inset(70% 0 0 0);
    transform: translate(3px, 0);
  }
  70%,
  100% {
    clip-path: inset(50% 0 50% 0);
    transform: none;
  }
}
/* Reduced motion: no movement, just an outline while it is new. */
@media (prefers-reduced-motion: reduce) {
  .tier.glitch {
    outline: 2px solid currentColor;
    outline-offset: 3px;
  }
}
</style>
