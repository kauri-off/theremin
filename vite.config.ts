import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  optimizeDeps: { exclude: ['@mediapipe/tasks-vision'] },
  build: { assetsInlineLimit: 0 },
})
