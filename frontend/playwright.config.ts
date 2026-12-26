import { defineConfig, devices } from '@playwright/test'

// Uses the Chrome that is already installed. PLAYWRIGHT_CHANNEL can name another
// browser (msedge); set it to "bundled" after "npx playwright install chromium".
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'chrome'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: {
    ...devices['Desktop Chrome'],
    channel: channel === 'bundled' ? undefined : channel,
    baseURL: 'http://localhost:4174',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build:demo && npm run preview:demo -- --port 4174 --strictPort',
    url: 'http://localhost:4174',
    timeout: 120_000,
  },
})
