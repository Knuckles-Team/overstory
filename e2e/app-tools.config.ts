import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

// The app of a sample connector in a real browser, behind the real authorization
// of this web interface. `APP_TOOLS_PYTHON` names a Python that has this package.
const cwd = fileURLToPath(new URL('..', import.meta.url))
const python = process.env.APP_TOOLS_PYTHON ?? '.venv/bin/python'

export default defineConfig({
  testDir: '.',
  testMatch: ['app-tools.browser.ts'],
  workers: 1,
  reporter: 'list',
  outputDir: '../test-results/app-tools',
  use: { baseURL: 'http://127.0.0.1:5208', browserName: 'chromium' },
  webServer: [
    { cwd, command: `${python} e2e/fixtures/app-tools/host.py 39102`, port: 39102, reuseExistingServer: false },
    {
      cwd,
      command:
        'pnpm exec vite --config e2e/fixtures/app-tools/vite.config.ts --host 127.0.0.1 --port 5208 --strictPort',
      url: 'http://127.0.0.1:5208',
      reuseExistingServer: false,
    },
  ],
})
