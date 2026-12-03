import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

// Offline browser test of workspace history with synthetic responses. Own port so a parallel lane never collides.
export default defineConfig({
  testDir: '.',
  testMatch: ['workspace-navigation-history.browser.ts'],
  workers: 1,
  reporter: 'list',
  outputDir: '../test-results/workspace-navigation-history',
  use: { baseURL: 'http://127.0.0.1:5235', browserName: 'chromium', screenshot: 'only-on-failure' },
  webServer: {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    command: 'pnpm exec vite --host 127.0.0.1 --port 5235 --strictPort',
    url: 'http://127.0.0.1:5235',
    reuseExistingServer: false,
  },
})
