<script setup lang="ts">
import AppHeader from './components/AppHeader.vue'
import NextUp from './components/NextUp.vue'
import AppFooter from './components/AppFooter.vue'
import UpdatePrompt from './components/UpdatePrompt.vue'
import { useSound } from './composables/useSound'

useSound()
</script>

<template>
  <AppHeader />
  <NextUp />
  <RouterView />
  <AppFooter />
  <UpdatePrompt />
</template>
