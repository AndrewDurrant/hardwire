import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

// Relative base + hash routing: the build runs from any path
// (GitHub Pages project URL, a sub-folder of the portfolio, a custom domain).
export default defineConfig({
  base: './',
  plugins: [
    vue(),
    tailwindcss(),
    // Offline: a service worker precaches the whole app, so it installs and runs with no
    // connection. Updates wait for a prompt (never a reload mid-run): see UpdatePrompt.vue.
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Hardwire',
        short_name: 'Hardwire',
        description: 'Four on the floor, every day. A cyberpunk touch-typing trainer.',
        theme_color: '#0a0b10',
        background_color: '#0a0b10',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // woff2 only: every browser that runs service workers reads it, so the .woff copies are dead weight
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    coverage: { include: ['src/**'], reporter: ['text-summary', 'text'] },
  },
})
