import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

const root = fileURLToPath(new URL('..', import.meta.url))

// spec: OVERSTORY-DESIGN-R003.3
// The production bundle under the host's real policy, on a port no other suite uses.
export default defineConfig({
  testDir: '.',
  testMatch: ['professional-ui.browser.ts'],
  workers: 1,
  reporter: 'list',
  timeout: 120_000,
  outputDir: '../test-results/professional-ui',
  use: {
    baseURL: 'http://127.0.0.1:5298',
    browserName: 'chromium',
    serviceWorkers: 'block',
    locale: 'en-US',
    timezoneId: 'UTC',
    deviceScaleFactor: 1,
  },
  webServer: {
    cwd: root,
    command:
      'pnpm exec vite build --outDir node_modules/.cache/professional-ui-dist && node e2e/fixtures/strict-style/serve.mjs',
    env: { STRICT_STYLE_DIST: 'node_modules/.cache/professional-ui-dist', STRICT_STYLE_PORT: '5298' },
    url: 'http://127.0.0.1:5298',
    reuseExistingServer: false,
    timeout: 400_000,
  },
})
