<script setup lang="ts">
import { useSound } from '@/composables/useSound'

/** Four step lights, one per beat of the click track: four on the floor, beat 1 in yellow. */
const { step } = useSound()
</script>

<template>
  <span class="flex items-center gap-1.5" aria-hidden="true">
    <i v-for="i in 4" :key="i" class="led" :class="{ on: step === i - 1, one: i === 1 }" />
  </span>
</template>

<style scoped>
.led {
  display: block;
  width: 10px;
  height: 10px;
  background: var(--color-c);
  box-shadow: 0 0 8px var(--color-c);
  opacity: 0.18;
  /* off: fade out, opacity only */
  transition: opacity 180ms cubic-bezier(0.2, 0, 0, 1);
}
.led.one {
  background: var(--color-y);
  box-shadow: 0 0 8px var(--color-y);
}
.led.on {
  opacity: 1;
  /* on: instant, so the light lands with the click */
  transition: none;
}
</style>
