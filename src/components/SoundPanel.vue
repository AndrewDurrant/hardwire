<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import type { Settings } from '@/types'
import { useProgressStore } from '@/stores/progress'
import { useSound } from '@/composables/useSound'
import { AMBIENT_NOTES, SOUND_OPTIONS } from '@/data/options'
import OptionBar from './OptionBar.vue'

// Listening-test switches: dev server only (the import is dropped from production builds).
const DevAudioPanel = import.meta.env.DEV ? defineAsyncComponent(() => import('./DevAudioPanel.vue')) : null

const progress = useProgressStore()
const { tempo } = useSound()
const s = computed(() => progress.settings)
// Tempo only matters while the click track is on.
const groups = computed(() => SOUND_OPTIONS.filter((g) => g.key !== 'clickAdj' || s.value.click))

const set = (key: keyof Settings, value: Settings[keyof Settings]) => progress.setSettings({ [key]: value })
const slider = (key: 'vol' | 'ambVol', e: Event) => set(key, +(e.target as HTMLInputElement).value)
</script>

<template>
  <section class="mb-3.5 border border-line bg-pan px-4 pt-3" aria-label="Sound settings">
    <OptionBar :groups="groups" :settings="s" @change="set" />
    <div class="mb-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-mute">
      <span class="flex items-center gap-2">
        <label for="snd-vol">Volume</label>
        <input
          id="snd-vol"
          type="range"
          min="0"
          max="1"
          step="0.05"
          :value="s.vol"
          class="range"
          @input="slider('vol', $event)"
        />
      </span>
      <span v-if="s.amb !== 'off'" class="flex items-center gap-2">
        <label for="snd-amb">Background volume</label>
        <input
          id="snd-amb"
          type="range"
          min="0"
          max="1"
          step="0.05"
          :value="s.ambVol"
          class="range"
          @input="slider('ambVol', $event)"
        />
      </span>
      <span v-if="s.click">Click track: {{ tempo() }} BPM, two keystrokes per beat</span>
    </div>
    <p v-if="s.amb !== 'off'" class="mb-3 text-sm text-mute">{{ AMBIENT_NOTES[s.amb] }}</p>
    <p class="mb-3 text-sm text-dim">
      For the tightest feel, use wired headphones or speakers: Bluetooth delays every sound.
    </p>
    <DevAudioPanel v-if="DevAudioPanel" />
  </section>
</template>

<style scoped>
.range {
  width: 140px;
  accent-color: var(--color-y);
}
</style>
