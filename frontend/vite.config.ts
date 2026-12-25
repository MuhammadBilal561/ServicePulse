import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_')
  const target = env.VITE_PROXY_TARGET || 'http://localhost:8000'
  const proxy = { '/api': target, '/health': target }

  return {
    plugins: [react(), tailwindcss()],
    // The mock service worker is only served when demo data is on.
    publicDir: env.VITE_DEMO_DATA === 'true' ? 'demo-public' : false,
    server: { proxy },
    preview: { proxy },
    test: {
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      include: ['src/**/*.test.{ts,tsx}'],
      restoreMocks: true,
      testTimeout: 15_000,
      // A fixed zone with an offset, so local/UTC mix-ups fail everywhere.
      env: { TZ: 'Asia/Karachi' },
    },
  }
})
