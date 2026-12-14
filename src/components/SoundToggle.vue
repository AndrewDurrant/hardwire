<script setup lang="ts">
import { useSound } from '@/composables/useSound'

const { on, toggle } = useSound()
</script>

<template>
  <button
    class="grid size-11 place-items-center hover:bg-y-ink/10"
    :aria-pressed="on"
    :title="on ? 'Sound on' : 'Sound off'"
    aria-label="Sound"
    @click="toggle"
  >
    <svg viewBox="0 0 24 24" class="size-6" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" stroke-linejoin="round" />
      <template v-if="on">
        <path d="M16 9.5a3.5 3.5 0 0 1 0 5" stroke-linecap="round" />
        <path d="M18.5 7a7 7 0 0 1 0 10" stroke-linecap="round" />
      </template>
      <path v-else d="M16.5 9.5l5 5m0-5l-5 5" stroke-linecap="round" />
    </svg>
  </button>
</template>
