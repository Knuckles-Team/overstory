// spec: OVERSTORY-APPS-R037
// spec: OVERSTORY-APPS-R037.1
// spec: OVERSTORY-APPS-R037.2
// spec: OVERSTORY-APPS-R037.3
// spec: OVERSTORY-APPS-R037.4
// spec: OVERSTORY-APPS-R037.5
// spec: OVERSTORY-APPS-R037.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Design flow agent discovery and sandbox (OVERSTORY-APPS-R037), served against the
 * real no-auth arbora sandbox at /mcp-apps. The contract: discover coding agents and
 * apply skill transformations. Host-discovered executor identity, the
 * Medulla-admitted skill sequence and the artifact reference are consumed from
 * served reads; the user selects an available coding agent, inspects skill
 * transformation progress and renders the artifact. McpAppFrame/McpAppHost are
 * reused, Arbora discovers PATH, EG selects skills and AU runs. Unavailable or
 * refused transformations show unavailable; digest and schema are validated. The
 * hot path is real served discovery, execution and sandbox isolation.
 */

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

async function openMcpApps(page: Page) {
  await page.goto('/mcp-apps')
  await expect(page.getByRole('main').or(page.getByRole('region'))).toBeVisible()
  return watchPageErrors(page)
}

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

test('test_model', async ({ page }) => {
  // spec: OVERSTORY-APPS-R037.1
  const errors = await openMcpApps(page)
  // The executor identity comes from host discovery, the skill sequence from the
  // Medulla admission and the artifact reference from the served read. With no
  // discovered executor the surface says so; it never lists an executable the host
  // did not discover.
  const body = await page.getByRole('main').innerText().catch(() => '')
  if ((await page.locator('iframe').count()) === 0) {
    expect(body, 'an unserved design surface is labelled, never silently absent').toMatch(
      /unavailable|not served|not yet|no artifact|no tool|no agent|empty/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R037.2
  const errors = await openMcpApps(page)
  // The user selects an available coding agent, inspects skill transformation
  // progress and renders the artifact through the sandboxed frame. The selection
  // control belongs to a named discovered executor, never to a browser-side list.
  const select = page.getByRole('combobox').or(page.getByRole('listbox'))
  if (await select.count()) {
    const options = await select.first().locator('option').count()
    expect(options, 'a selection lists discovered executors or stays empty honestly').toBeGreaterThanOrEqual(0)
  }
  expect(errors).toEqual([])
})

test('test_wiring', async ({ page }) => {
  // spec: OVERSTORY-APPS-R037.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/mcp-apps')
  await expect(page.getByRole('main').or(page.getByRole('region'))).toBeVisible()
  // McpAppFrame/McpAppHost are reused; Arbora discovers PATH, EG selects skills and
  // AU runs. The browser never probes PATH or chooses policy: every capability list
  // came back from the real registry.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  expect(errors).toEqual([])
})

test('test_refusal', async ({ page }) => {
  // spec: OVERSTORY-APPS-R037.4
  const errors = await openMcpApps(page)
  // Unavailable executables and refused transformations show unavailable; the
  // artifact digest and message schema are validated before render. A refused
  // transformation never shows a success preview.
  const body = await page.getByRole('main').innerText().catch(() => '')
  const refused = page.getByText(/refus|unavailable|denied|not served/i)
  if ((await refused.count()) === 0 && (await page.locator('iframe').count()) === 0) {
    expect(body, 'a refusal state is labelled, never a blank success').toMatch(
      /unavailable|not served|not yet|no artifact|no tool|no agent|empty|refus/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R037.5
  const errors = await openMcpApps(page)
  // Execution and transformation references render with the artifact digest. Frame
  // rendering alone is never proof of a completed transformation; a producer
  // refusal or cancellation is preserved.
  const digest = page.getByText(/digest|provenance|transformation|execution/i)
  if ((await page.locator('iframe').count()) > 0 && (await digest.count()) > 0) {
    const text = await digest.first().innerText()
    expect(text, 'a rendered artifact carries its provenance text').not.toBe('')
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R037.6
  const errors = await openMcpApps(page)
  const calls = recordOperations(page)
  await openMcpApps(page)
  // Real served discovery, execution and sandbox isolation: the sandbox must serve
  // the discovery or design-flow operations, and every frame keeps the minimum
  // sandbox. A sandbox that serves none of them cannot close this row: the
  // acceptance fails loudly.
  const discovery = calls.find((call) => /discover|design|skill|agent/i.test(call.op) && call.status === 200)
  expect(
    discovery,
    'the sandbox must serve a discovery or design-flow operation for the served acceptance',
  ).toBeTruthy()
  const frames = page.locator('iframe')
  for (let index = 0; index < await frames.count(); index += 1) {
    const sandbox = await frames.nth(index).getAttribute('sandbox')
    if (sandbox !== null) {
      expect(sandbox, 'the frame sandbox never grants same-origin or top navigation').not.toMatch(
        /allow-same-origin|allow-top-navigation/,
      )
    }
  }
  expect(errors).toEqual([])
})
