import { defineConfig } from '@playwright/test'

// These tests empty the local database, so they run one at a time.
const PORT = 3100
const BOT_CHECK = 3190
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  forbidOnly: !!process.env.CI,
  timeout: 20_000,
  expect: { timeout: 6_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    timezoneId: 'America/New_York', // The app must show Manila time wherever the phone thinks it is.
  },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1280, height: 900 } } },
    { name: 'phone', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: [
    { command: `node tests/e2e/fake-turnstile.mjs ${BOT_CHECK}`, url: `http://127.0.0.1:${BOT_CHECK}/`, reuseExistingServer: !process.env.CI },
    {
      command: `npm run build && npx next start -p ${PORT}`,
      url: `http://127.0.0.1:${PORT}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: { TURNSTILE_VERIFY_URL: `http://127.0.0.1:${BOT_CHECK}/` },
    },
  ],
})
