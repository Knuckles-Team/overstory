import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

const stubPort = Number(process.env.IDE_STUB_PORT ?? 39200)
const cwd = fileURLToPath(new URL('..', import.meta.url))

// The IDE page, served by the app's own vite dev server, in front of the arbora served-operations stub of
// `e2e/fixtures/ide-stub/server.mjs`. With a real workspace host and arbora (ARBORA-OPS-R996) the same spec runs
// unchanged: set `PLAYWRIGHT_BASE_URL` to the served host and skip the stub servers.
export default defineConfig({
  testDir: '.',
  testMatch: ['ide-served.spec.ts'],
  workers: 1,
  reporter: 'list',
  outputDir: '../test-results/ide-served',
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:5209',
    browserName: 'chromium',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    // A host without the matching downloaded browser points this at a Chromium it has.
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined },
  },
  webServer: [
    {
      cwd,
      command: `node e2e/fixtures/ide-stub/server.mjs ${String(stubPort)}`,
      url: `http://127.0.0.1:${String(stubPort)}/health`,
      reuseExistingServer: false,
    },
    {
      cwd,
      command:
        'pnpm exec vite --config e2e/fixtures/ide-stub/vite.config.ts --host 127.0.0.1 --port 5209 --strictPort',
      env: { IDE_STUB_PORT: String(stubPort) },
      url: 'http://127.0.0.1:5209',
      reuseExistingServer: false,
    },
  ],
})
