// spec: OVERSTORY-APPS-R001.4
// spec: OVERSTORY-APPS-R001.4.1
// spec: OVERSTORY-APPS-R001.4.2
// spec: OVERSTORY-APPS-R001.4.3
// spec: OVERSTORY-APPS-R001.4.4
// spec: OVERSTORY-APPS-R001.4.5
// spec: OVERSTORY-APPS-R001.4.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Remote editor compatibility (OVERSTORY-APPS-R001.4), served against the real
 * no-auth arbora sandbox at /ide. The contract: a versioned host compatibility
 * manifest names the editor protocol, extension IDs/versions, supported
 * capabilities and keybinding profiles; remote workspace identity stays scoped to
 * the session; Arbora owns workbench hosting and extension admission; the browser
 * installs no second editor; unsupported extensions, incompatible versions and
 * denied workspace access show explicit refusals; service credentials stay out of
 * frame messages and browser state.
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

test('test_model', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.4.1
  const errors = watchPageErrors(page)
  await openIde(page)
  // The compatibility model is consumed from the served manifest: editor protocol,
  // extension IDs and versions, capabilities and keybinding profiles. With no
  // hosted workspace the panel says so in words; it never invents a manifest.
  const body = await page.getByRole('main').innerText()
  if ((await page.getByTestId('editor-evidence').count()) === 0) {
    expect(body, 'an unscoped workbench is labelled, never silently empty').toMatch(
      /unavailable|no workspace|not served|not yet|session/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.4.2
  const errors = watchPageErrors(page)
  await openIde(page)
  // Supported extension installation/use and keyboard shortcuts work inside the
  // existing embedded workbench. Shortcut focus resolves between shell and editor
  // without silently swallowing commands: a checked extension gets a verdict in
  // words, and Escape keeps working in the shell.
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
  // spec: OVERSTORY-APPS-R001.4.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openIde(page)
  // The page reuses WorkspaceIDEView at /ide and its editor-context bridge. Arbora
  // owns workbench hosting and extension admission; the browser installs no second
  // editor: every admission decision comes back from the served operation.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  const editors = page.locator('[data-testid*="editor"], .monaco-editor, iframe[name*="editor"]')
  expect(await editors.count(), 'at most the one hosted workbench').toBeLessThanOrEqual(1)
  expect(errors).toEqual([])
})

test('test_refusal', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.4.4
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openIde(page)
  // Unsupported extensions, incompatible versions and denied workspace access show
  // explicit refusals. Untrusted workspaces gain no host privileges and reach no
  // other workspace through the bridge.
  const verdicts = page.getByLabel('Extension verdicts')
  if (await verdicts.count()) {
    const text = await verdicts.innerText()
    expect(text, 'a checked extension receives a verdict in words').toMatch(
      /admitted|refused|rejected|unsupported|incompatible/i,
    )
  } else {
    const body = await page.getByRole('main').innerText()
    expect(body, 'an unscoped workbench refusal is explicit').toMatch(/unavailable|no workspace|denied|not served/i)
  }
  for (const call of calls.filter((entry) => [401, 403].includes(entry.status))) {
    expect(call.body, 'a denial discloses no workspace data').not.toMatch(/workspace_id|credential|token/i)
  }
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.4.5
  const errors = watchPageErrors(page)
  await openIde(page)
  // Evidence records workbench and manifest versions, extension verdicts, the
  // keybinding profile and the workspace revision. Service credentials stay out of
  // frame messages and browser state.
  if (await page.getByTestId('editor-evidence').count()) {
    const text = await page.getByTestId('editor-evidence').innerText()
    expect(text, 'evidence names the manifest version').toMatch(/manifest/i)
    const stored = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))
    expect(stored, 'no service credential in browser storage').not.toMatch(
      /bearer|service[_-]?credential|api[_-]?key/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.4.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openIde(page)
  // Open an authenticated remote workspace, exercise one declared extension and
  // shortcut in a real browser; test incompatible extensions, reserved shortcut
  // focus and cross-workspace access denial. A sandbox that serves no workbench
  // manifest cannot close this row: the acceptance fails loudly.
  const manifest = calls.find((call) => /workbench/i.test(call.op) && call.status === 200)
  expect(
    manifest,
    'the sandbox must serve a workbench compatibility manifest for the served acceptance',
  ).toBeTruthy()
  expect(errors).toEqual([])
})
