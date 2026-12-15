import { defineConfig } from '@playwright/test'

const port = Number(process.env.STRATA_TEST_PORT ?? 4173)
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid STRATA_TEST_PORT')
const origin = 'http://127.0.0.1:' + port
export default defineConfig({
  testDir: './tests/browser',
  forbidOnly: !!process.env.CI,
  workers: 1,
  use: { baseURL: origin, trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port ' + port + ' --strictPort',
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
