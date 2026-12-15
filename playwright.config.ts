import { defineConfig } from '@playwright/test'

const origin = 'http://127.0.0.1:4173'
export default defineConfig({
  testDir: './tests/browser',
  forbidOnly: !!process.env.CI,
  workers: 1,
  use: { baseURL: origin, trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: origin,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      args: process.env.STRATA_TEST_SWIFTSHADER === '1' ? ['--enable-unsafe-swiftshader'] : [],
    } } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
})
