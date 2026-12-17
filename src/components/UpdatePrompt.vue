<script setup lang="ts">
import { computed } from 'vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'
import { useRunStore } from '@/stores/run'

/**
 * Registers the service worker and offers a new version when one is deployed.
 * Never shown mid-run: a reload would throw away the text you are typing.
 */
const { needRefresh, updateServiceWorker } = useRegisterSW()
const run = useRunStore()
const typing = computed(() => run.startedAt > 0 && !run.done)
</script>

<template>
  <div
    v-if="needRefresh && !typing"
    role="status"
    class="fixed right-4 bottom-4 z-50 flex items-center gap-3 border border-line bg-pan2 px-4 py-3 text-sm shadow-lg"
  >
    <span class="text-mute">A new version of Hardwire is ready.</span>
    <button class="btn btn-pri" @click="updateServiceWorker(true)">Reload</button>
    <button class="btn" @click="needRefresh = false">Later</button>
  </div>
</template>
