<script setup lang="ts">
import type { Settings } from '@/types'

export type OptionGroup = {
  [K in keyof Settings]: { key: K; label: string; values: [Settings[K], string][] }
}[keyof Settings]

defineProps<{ groups: OptionGroup[]; settings: Settings }>()
const emit = defineEmits<{ change: [key: keyof Settings, value: Settings[keyof Settings]] }>()
</script>

<template>
  <div class="mb-3.5 flex flex-wrap gap-x-5.5 gap-y-2.5">
    <div v-for="g in groups" :key="g.key" class="flex flex-wrap items-center gap-1" role="group" :aria-label="g.label">
      <span class="mr-1.5 text-sm text-mute">{{ g.label }}</span>
      <button
        v-for="[value, text] in g.values"
        :key="String(value)"
        class="min-h-10 border border-line px-3 py-1.5 text-[15px] font-semibold text-mute hover:border-dim hover:text-ink aria-pressed:border-y aria-pressed:bg-pan2 aria-pressed:text-y"
        :aria-pressed="settings[g.key] === value"
        @click="emit('change', g.key, value)"
      >
        {{ text }}
      </button>
    </div>
  </div>
</template>
