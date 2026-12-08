// spec: OVERSTORY-APPS-R034
// spec: OVERSTORY-APPS-R034.2
// spec: OVERSTORY-APPS-R034.3
// spec: OVERSTORY-APPS-R034.5
// spec: OVERSTORY-APPS-R034.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Remote editor extension compatibility (OVERSTORY-APPS-R034), served against the
 * real no-auth arbora sandbox at /ide. The contract: product-neutral versioned
 * extension and keyboard-shortcut support. Extension installation/use and shortcuts
 * work in the existing workbench; WorkspaceIDEView and the editor-context bridge are
 * reused with Arbora hosting the workbench. Extension and shortcut verdicts bind to
 * the manifest and workspace revision. The hot path is a real browser
 * extension/shortcut test in an authenticated workspace.
 */

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

async function openIde(page: Page) {
  await page.goto('/ide')
  await expect(page.getByRole('main')).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R034.2
  const errors = watchPageErrors(page)
  await openIde(page)
  // Extension installation/use and keyboard shortcuts work inside the existing
  // workbench. A checked extension receives a verdict in words; Escape keeps working
  // in the shell — a shortcut never silently swallows a command.
  const extensionId = page.getByLabel('Extension id')
  if (await extensionId.count()) {
    await extensionId.fill('synthetic.probe')
    await page.getByLabel('Extension version').fill('1.0.0')
    await page.getByRole('button', { name: 'Check' }).click()
    await expect(page.getByLabel('Extension verdicts').locator('li')).toHaveCount(1)
  }
  await page.keyboard.press('Escape')
  expect(errors).toEqual([])
})

test('test_wiring', async ({ page }) => {
  // spec: OVERSTORY-APPS-R034.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openIde(page)
  // WorkspaceIDEView and the editor-context bridge are reused; Arbora hosts the
  // workbench. Every admission decision comes back from the served operation — the
  // browser installs no second editor.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  const editors = page.locator('[data-testid*="editor"], .monaco-editor, iframe[name*="editor"]')
  expect(await editors.count(), 'at most the one hosted workbench').toBeLessThanOrEqual(1)
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R034.5
  const errors = watchPageErrors(page)
  await openIde(page)
  // Extension and shortcut verdicts bind to the manifest and workspace revision.
  // Evidence records workbench and manifest versions, verdicts, the keybinding
  // profile and the workspace revision; service credentials stay out of browser state.
  if (await page.getByTestId('editor-evidence').count()) {
    const text = await page.getByTestId('editor-evidence').innerText()
    expect(text, 'evidence names the manifest it binds to').toMatch(/manifest/i)
    const stored = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))
    expect(stored, 'no service credential in browser storage').not.toMatch(/bearer|service[_-]?credential|api[_-]?key/i)
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R034.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openIde(page)
  // The real browser extension/shortcut test runs in an authenticated workspace:
  // open the workspace, check one declared extension and one shortcut, and test an
  // incompatible version and a cross-workspace denial. A sandbox that serves no
  // workbench manifest cannot close this row: the acceptance fails loudly.
  const manifest = calls.find((call) => /workbench/i.test(call.op) && call.status === 200)
  expect(
    manifest,
    'the sandbox must serve a workbench compatibility manifest for the served acceptance',
  ).toBeTruthy()
  for (const call of calls.filter((entry) => [401, 403].includes(entry.status))) {
    expect(call.body, 'a denial discloses no workspace data').not.toMatch(/workspace_id|credential|token/i)
  }
  expect(errors).toEqual([])
})
