import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// Relative base + hash routing: the build runs from any path
// (GitHub Pages project URL, a sub-folder of the portfolio, a custom domain).
export default defineConfig({
  base: './',
  plugins: [vue(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    coverage: { include: ['src/**'], reporter: ['text-summary', 'text'] },
  },
})
