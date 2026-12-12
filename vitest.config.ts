import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
export default defineConfig({
  resolve: {
    alias: {
      '@': decodeURIComponent(new URL('./src', import.meta.url).pathname),
    },
  },
  plugins: [react()],
  test: { environment: 'jsdom', setupFiles: ['src/testSetup.ts'] },
})
