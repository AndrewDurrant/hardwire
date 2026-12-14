<script setup lang="ts">
import AppHeader from './components/AppHeader.vue'
import NextUp from './components/NextUp.vue'
import AppFooter from './components/AppFooter.vue'
</script>

<template>
  <AppHeader />
  <NextUp />
  <RouterView />
  <AppFooter />
</template>
