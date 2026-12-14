<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ items: { c: string; v: number }[]; color: string; format: (v: number) => string }>()
const max = computed(() => Math.max(...props.items.map((x) => x.v), 1))
</script>

<template>
  <div v-if="items.length" class="flex flex-col gap-[7px]">
    <div
      v-for="x in items"
      :key="x.c"
      class="grid grid-cols-[3.2em_minmax(0,1fr)_4.4em] items-center gap-2.5 text-[15px]"
    >
      <code class="font-mono text-base font-semibold text-ink">{{ x.c === ' ' ? '␣' : x.c }}</code>
      <i class="block h-3 bg-line"
        ><b class="block h-full" :style="{ width: Math.max(3, (x.v / max) * 100) + '%', background: color }"
      /></i>
      <span class="text-right text-mute tabular-nums">{{ format(x.v) }}</span>
    </div>
  </div>
  <p v-else class="m-0 text-mute">Needs a few more runs.</p>
</template>
