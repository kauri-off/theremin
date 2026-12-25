import adapter from '@sveltejs/adapter-static'
import { sveltekit } from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      adapter: adapter({ pages: 'dist' }),
      paths: { base: process.env.BASE_PATH as '' | `/${string}` | undefined },
    }),
  ],
  optimizeDeps: { exclude: ['@mediapipe/tasks-vision'] },
  build: { assetsInlineLimit: 0 },
})
