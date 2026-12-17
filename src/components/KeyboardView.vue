<script setup lang="ts">
import { FINGER, KEY_ROWS } from '@/data/keyboard'
import type { KeyStat } from '@/types'

const props = defineProps<{
  /** keys to light up */
  active?: (string | null)[]
  /** per-key stats: colours keys by miss rate */
  heat?: Record<string, KeyStat>
}>()

// Each key's glow layer, so a keypress can flash it.
const els = new Map<string, HTMLElement>()
const keep = (id: string) => (el: unknown) => {
  if (el instanceof HTMLElement) els.set(id, el)
  else els.delete(id)
}

/**
 * Flash a key that was just pressed: the finger's colour for a hit, magenta for a miss.
 * Opacity only (composited, no layout), through the Web Animations API so a repeat press
 * of the same key restarts cleanly.
 */
function pulse(id: string, ok: boolean) {
  const glow = els.get(id)
  if (!glow?.animate) return
  glow.style.setProperty('--gc', ok ? 'var(--fc)' : 'var(--color-m)')
  glow.getAnimations().forEach((a) => a.cancel())
  glow.animate([{ opacity: ok ? 0.55 : 0.8 }, { opacity: 0 }], {
    duration: ok ? 220 : 320,
    easing: 'cubic-bezier(0.2, 0, 0, 1)',
  })
}
defineExpose({ pulse })

function style(id: string, w: number | undefined, row: number) {
  const st: Record<string, string> = {}
  if (w && row < 4) st.flexGrow = String(w)
  const s = props.heat?.[id === 'space' ? ' ' : id]
  if (s && s.n >= 8) {
    const m = Math.min(1, s.m / s.n / 0.15)
    st.background = `color-mix(in srgb, var(--color-m) ${Math.round(m * 85)}%, var(--color-pan2))`
  }
  return st
}
</script>

<template>
  <div class="mx-auto flex max-w-[860px] flex-col gap-[5px] select-none" aria-hidden="true">
    <div v-for="(row, ri) in KEY_ROWS" :key="ri" class="flex gap-[5px]" :class="{ 'justify-center': ri === 4 }">
      <div
        v-for="k in row"
        :key="k.id"
        class="key"
        :class="[
          'f-' + (FINGER[k.id] ?? 'th'),
          {
            wide: k.label,
            home: k.id === 'f' || k.id === 'j',
            on: active?.includes(k.id),
            space: ri === 4,
          },
        ]"
        :style="style(k.id, k.w, ri)"
      >
        <span :ref="keep(k.id)" class="glow" />
        {{ k.label ?? k.id }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.key {
  flex: 1 1 0;
  height: clamp(30px, 4.6vw, 46px);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  background: var(--color-pan2);
  border: 1px solid var(--color-line);
  border-bottom: 3px solid var(--fc);
  font: 600 clamp(10px, 1.5vw, 15px) / 1 var(--font-mono);
  color: var(--color-mute);
}
.key {
  /* lets the glow sit above the key's background but under its label */
  isolation: isolate;
}
.glow {
  position: absolute;
  inset: -1px;
  z-index: -1;
  background: var(--gc, var(--fc));
  box-shadow: 0 0 16px var(--gc, var(--fc));
  opacity: 0;
  pointer-events: none;
}
.key.wide {
  font-family: var(--font-ui);
  font-size: clamp(9px, 1.2vw, 13px);
}
.key.space {
  flex: 0 0 46%;
}
.key.home::after {
  content: '';
  position: absolute;
  bottom: 5px;
  width: 10px;
  height: 2px;
  background: var(--color-mute);
}
.key.on {
  background: var(--fc);
  color: #05060a;
  box-shadow: 0 0 18px var(--fc);
}
</style>
