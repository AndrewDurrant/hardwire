<script setup lang="ts">
import { LESSONS, lessonLabel } from '@/data/lessons'

defineProps<{ stars: Record<number, number>; current?: number; next: number | null }>()
defineEmits<{ pick: [i: number] }>()
</script>

<template>
  <section class="mt-7.5">
    <h2 class="mb-1 text-2xl leading-tight font-bold">Lesson path</h2>
    <p class="mb-3.5 text-mute">
      Home row first, then reach up, then down. Pass a lesson at 94% accuracy and its target speed; more stars for
      cleaner, faster runs.
    </p>
    <div class="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
      <button
        v-for="(L, i) in LESSONS"
        :key="i"
        class="flex min-h-24 flex-col gap-1 border p-3 text-left hover:border-dim"
        :class="i === current ? 'border-y bg-pan2' : 'border-line bg-pan'"
        @click="$emit('pick', i)"
      >
        <span class="font-mono text-lg leading-tight font-semibold break-all text-ink">{{ lessonLabel(L) }}</span>
        <span class="text-sm text-mute">
          {{ L.n }}<span v-if="i === next" class="text-c"> · next</span>
        </span>
        <span class="mt-auto text-[15px] tracking-[2px] text-y" :aria-label="`${stars[i] ?? 0} of 3 stars`">
          {{ '★'.repeat(stars[i] ?? 0) }}<span class="text-dim">{{ '★'.repeat(3 - (stars[i] ?? 0)) }}</span>
        </span>
      </button>
    </div>
  </section>
</template>
