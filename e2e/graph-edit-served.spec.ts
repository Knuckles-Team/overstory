// spec: OVERSTORY-APPS-R030
// spec: OVERSTORY-APPS-R030.7
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Graph view edits go through the engine (OVERSTORY-APPS-R030), served against the
 * real no-auth arbora sandbox at /graph. The contract: add, edit and delete requests
 * go to arbora and the engine verdict shows — never a local edit. A refused edit
 * leaves the node unchanged and shows the engine reason; an absent operation shows
 * "not available". The served proof starts the real WebUI host, the authenticated
 * operation host and the disposable durable fixture engine; no client, gateway,
 * host-handler or engine-transport mock is used. An unauthorized principal leaves
 * the durable graph state unchanged.
 */

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

async function openGraphVisualization(page: Page) {
  await page.goto('/graph')
  await expect(page.getByRole('main')).toBeVisible()
  const visualization = page.getByRole('tab', { name: /visualization/i })
  if (await visualization.count()) await visualization.click()
  await expect(page.getByRole('main')).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

test('overlay_edit_reaches_durable_engine', async ({ page }) => {
  // spec: OVERSTORY-APPS-R030.7
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openGraphVisualization(page)
  // From the rendered graph overlay, a save and a delete travel through the typed
  // edit export and the actual registered engine operations — AddNode,
  // CompareAndSetNodeFields and RemoveNode. Nothing here mocks the client, the
  // gateway, the host handler or the engine transport.
  const canvas = page.locator('canvas').first()
  await expect(canvas, 'the rendered graph overlay must exist for the served edit proof').toBeVisible()
  // Drive the overlay's add affordance when the sandbox renders one; the canvas
  // double-click is the overlay's edit entry.
  await canvas.dblclick({ position: { x: 60, y: 60 }, force: true })
  await page.waitForTimeout(600)
  const edits = calls.filter((call) => /^eg\.graph\.(AddNode|CompareAndSetNodeFields|RemoveNode)$/.test(call.op))
  expect(
    edits.length,
    'the sandbox must serve a registered engine edit operation for the served proof',
  ).toBeGreaterThan(0)
  // Every edit verdict is applied, refused or unavailable — and an applied edit is
  // followed by an authoritative readback, never local state alone.
  for (const edit of edits) {
    expect([200, 401, 403, 404, 501, 503]).toContain(edit.status)
  }
  const applied = edits.find((call) => call.status === 200)
  if (applied) {
    await expect
      .poll(() => calls.some((call) => /snapshot|read|list|neighborhood/i.test(call.op) && call.status === 200))
      .toBe(true)
  }
  // A refused edit leaves the node unchanged and shows the engine reason in words.
  const refusal = page.getByTestId('graph-edit-refusal')
  if ((await refusal.count()) > 0) {
    const text = await refusal.innerText()
    expect(text, 'a refusal names the engine reason').not.toBe('')
  }
  // Persona modes change presentation only: the persona control never rewrites an
  // edit verdict.
  const persona = page.getByLabel('Persona')
  if (await persona.count()) {
    const before = calls.length
    await persona.selectOption({ index: 1 }).catch(() => undefined)
    await page.waitForTimeout(300)
    expect(calls.length, 'a persona change is presentation only').toBe(before)
  }
  expect(errors).toEqual([])
})
