import { defineConfig } from '@playwright/test'
import base from './loopback-arbora.config'

// The same real no-auth arbora sandbox, for the served acceptance specs whose names the rows fix
// (`*-served.spec.ts`, `composed-deployment-acceptance.spec.ts`). It adds no fixture of its own.
export default defineConfig({
  ...base,
  testMatch: ['*-served.spec.ts', 'composed-deployment-acceptance.spec.ts', 'workspace-redesign-measured.spec.ts'],
  outputDir: '../test-results/loopback-served',
})
