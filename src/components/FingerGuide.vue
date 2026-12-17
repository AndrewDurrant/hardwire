<script setup lang="ts">
import { computed, onBeforeUnmount, useTemplateRef } from 'vue'
import { useRunStore } from '@/stores/run'
import { FINGER_NAME, fingerHint } from '@/data/keyboard'
import KeyboardView from './KeyboardView.vue'

const run = useRunStore()
const hint = computed(() => (run.nextChar == null ? null : fingerHint(run.nextChar)))

// Flash the key you actually pressed (and its Shift), so a miss shows where your finger went.
const kb = useTemplateRef('kb')
const off = run.onEvent((e) => {
  if (e.type !== 'key' || !kb.value) return
  const pressed = fingerHint(e.typed)
  kb.value.pulse(pressed.key, e.ok)
  if (pressed.shiftKey) kb.value.pulse(pressed.shiftKey, e.ok)
})
onBeforeUnmount(off)

const LEGEND = [
  ['lp', 'Pinkies'],
  ['lr', 'Ring'],
  ['lm', 'Middle'],
  ['li', 'Index'],
  ['th', 'Thumbs'],
] as const
</script>

<template>
  <p class="mt-3 mb-2.5 min-h-[1.5em] text-[15px] text-mute">
    <template v-if="hint">
      Next: <b class="text-ink">{{ hint.name }}</b> with your {{ FINGER_NAME[hint.finger] }}
      <template v-if="hint.shiftKey">
        · hold <b class="text-ink">{{ hint.shiftKey === 'rs' ? 'right' : 'left' }} Shift</b> with the other pinky
      </template>
    </template>
  </p>
  <KeyboardView ref="kb" :active="hint ? [hint.key, hint.shiftKey] : []" />
  <div class="mt-2.5 flex flex-wrap justify-center gap-x-4.5 gap-y-1 text-sm text-mute">
    <span v-for="[f, label] in LEGEND" :key="f" :class="'f-' + f">
      <i class="mr-1.5 inline-block size-3 bg-(--fc) align-[-1px]" />{{ label }}
    </span>
  </div>
</template>
