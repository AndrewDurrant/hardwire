<script setup lang="ts">
import { DEBUG_DEFAULTS, DEBUG_KEY, debug, type AudioDebug } from '@/audio/engine'

/**
 * Dev server only: switch stages of the audio chain off one at a time and listen.
 * Each change reloads the page (click or type once to wake audio again).
 */
const ROWS: { key: keyof AudioDebug; label: string; values: [AudioDebug[keyof AudioDebug], string][] }[] = [
  {
    key: 'click',
    label: '1 · Key click (Soft)',
    values: [
      ['noise', 'Noise'],
      ['tick', 'Pure tick'],
      ['off', 'Off'],
    ],
  },
  {
    key: 'shelf',
    label: '2 · Low-end cut on keys',
    values: [
      [true, 'On'],
      [false, 'Off'],
    ],
  },
  {
    key: 'keysLimiter',
    label: '3 · Keys limiter',
    values: [
      [true, 'On'],
      [false, 'Off'],
    ],
  },
  {
    key: 'safety',
    label: '4 · Safety limiter',
    values: [
      [true, 'On'],
      [false, 'Off'],
    ],
  },
  {
    key: 'drift',
    label: '5 · Background drift',
    values: [
      [true, 'On'],
      [false, 'Off'],
    ],
  },
]

function set(key: keyof AudioDebug, value: AudioDebug[keyof AudioDebug]) {
  localStorage.setItem(DEBUG_KEY, JSON.stringify({ ...debug, [key]: value }))
  location.reload()
}
function reset() {
  localStorage.removeItem(DEBUG_KEY)
  location.reload()
}
const changed = (k: keyof AudioDebug) => debug[k] !== DEBUG_DEFAULTS[k]
</script>

<template>
  <div class="mb-3 border border-dashed border-m/60 p-3 text-sm">
    <p class="mb-2 font-bold text-m">Listening test (dev only)</p>
    <div v-for="r in ROWS" :key="r.key" class="mb-1.5 flex flex-wrap items-center gap-2">
      <span class="w-48" :class="changed(r.key) ? 'text-m' : 'text-mute'">{{ r.label }}</span>
      <button
        v-for="[v, label] in r.values"
        :key="String(v)"
        class="btn"
        :class="{ 'btn-pri': debug[r.key] === v }"
        @click="set(r.key, v)"
      >
        {{ label }}
      </button>
    </div>
    <button class="btn mt-1" @click="reset">Reset all</button>
  </div>
</template>
