<script setup lang="ts">
import { useProgressStore } from '@/stores/progress'
const progress = useProgressStore()
</script>

<template>
  <footer class="mt-2.5 border-t border-line">
    <div class="wrap flex flex-wrap justify-between gap-x-5 gap-y-2 py-4 text-sm text-mute">
      <span>
        {{
          progress.storage === 'idb'
            ? 'Progress is saved in this browser (IndexedDB).'
            : 'Storage is unavailable here, so progress lasts until you close the tab.'
        }}
      </span>
      <span>Esc: new text · Enter after a run: next up · Ctrl+Backspace: delete word</span>
    </div>
  </footer>
</template>
