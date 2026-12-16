import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

const proxy = { '/api': 'http://localhost:3000' }
export default defineConfig({
  plugins: [tailwindcss()],
  server: { proxy },
  preview: { proxy }
})
