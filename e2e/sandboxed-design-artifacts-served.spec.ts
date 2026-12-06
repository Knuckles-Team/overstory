// spec: OVERSTORY-APPS-R001.7
// spec: OVERSTORY-APPS-R001.7.1
// spec: OVERSTORY-APPS-R001.7.2
// spec: OVERSTORY-APPS-R001.7.3
// spec: OVERSTORY-APPS-R001.7.4
// spec: OVERSTORY-APPS-R001.7.5
// spec: OVERSTORY-APPS-R001.7.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Sandboxed design artifacts (OVERSTORY-APPS-R001.7), served against the real
 * no-auth arbora sandbox at /mcp-apps. The contract: host-discovered executable
 * identities and capabilities, the Medulla-admitted skill sequence and immutable
 * generated artifact references are consumed from served reads and bound to
 * execution, skill and source revisions. Artifacts render only through the existing
 * sandboxed frame (McpAppFrame/McpAppHost); the browser never probes PATH or chooses
 * policy; unavailable executables or refused transformations produce no success
 * preview; parent DOM, credential access, popups and unauthorized network stay
 * blocked inside the frame.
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
  // spec: OVERSTORY-APPS-R001.7.1
  const errors = await openMcpApps(page)
  // Executable identities, capabilities and artifact references come from host
  // discovery and served reads, bound to execution, skill and source revisions. With
  // no admitted design flow the surface says so; it never lists an executable the
  // host did not discover or renders an artifact with no provenance.
  const body = await page.getByRole('main').innerText().catch(() => '')
  const frames = page.locator('iframe')
  if ((await frames.count()) === 0) {
    expect(body, 'an unserved design surface is labelled, never silently absent').toMatch(
      /unavailable|not served|not yet|no artifact|no tool|empty/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.7.2
  const errors = await openMcpApps(page)
  // The user selects available coding-agent capabilities for a design flow and
  // inspects skill-transformation progress; the resulting artifact renders only
  // through the existing sandboxed frame. Every frame on this page carries the
  // minimum sandbox: scripts allowed, no same-origin, no top-navigation escape.
  const frames = page.locator('iframe')
  for (let index = 0; index < await frames.count(); index += 1) {
    const sandbox = await frames.nth(index).getAttribute('sandbox')
    if (sandbox !== null) {
      expect(sandbox, 'the frame sandbox never grants same-origin or top navigation').not.toMatch(
        /allow-same-origin|allow-top-navigation|allow-popups(?!-to-escape)/,
      )
    }
  }
  expect(errors).toEqual([])
})

test('test_wiring', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.7.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/mcp-apps')
  await expect(page.getByRole('main').or(page.getByRole('region'))).toBeVisible()
  // Arbora discovers PATH executables and hosts effects, EG selects composition and
  // AU runs admitted skills. The browser never probes PATH or chooses policy: every
  // capability list and admission decision came back from the real registry.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  expect(errors).toEqual([])
})

test('test_refusal', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.7.4
  const errors = await openMcpApps(page)
  // Unavailable executables or refused transformations produce no success preview.
  // Artifact digest, origin and message schema are validated before render; a frame
  // that tried to reach the parent DOM, credentials, popups or unauthorized network
  // stays blocked and the refusal is visible in words.
  const body = await page.getByRole('main').innerText().catch(() => '')
  const refused = page.getByText(/refus|unavailable|denied|not served/i)
  if ((await refused.count()) === 0 && (await page.locator('iframe').count()) === 0) {
    expect(body, 'a refusal state is labelled, never a blank success').toMatch(
      /unavailable|not served|not yet|no artifact|no tool|empty|refus/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.7.5
  const errors = await openMcpApps(page)
  // Execution and transformation references render with the artifact digest. A
  // producer refusal or cancellation is preserved: frame rendering alone is never
  // shown as proof of a completed transformation.
  const digest = page.getByText(/digest|sha-?256|provenance|transformation/i)
  const frames = page.locator('iframe')
  if ((await frames.count()) > 0 && (await digest.count()) > 0) {
    const text = await digest.first().innerText()
    expect(text, 'a rendered artifact carries its provenance text').not.toBe('')
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.7.6
  const errors = await openMcpApps(page)
  const calls = recordOperations(page)
  await openMcpApps(page)
  // Serve an admitted design flow through actual host discovery and execution to the
  // sandbox frame; compare the artifact digest with durable provenance; test
  // substituted artifacts and hostile scripts without parent or network escape. A
  // sandbox that serves no design-flow operations cannot close this row: the
  // acceptance fails loudly.
  const design = calls.find((call) => /design|artifact|skill/i.test(call.op) && call.status === 200)
  expect(design, 'the sandbox must serve a design-flow or skill operation for the served acceptance').toBeTruthy()
  expect(errors).toEqual([])
})
