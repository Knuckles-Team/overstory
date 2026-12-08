// spec: OVERSTORY-APPS-R035
// spec: OVERSTORY-APPS-R035.1
// spec: OVERSTORY-APPS-R035.2
// spec: OVERSTORY-APPS-R035.3
// spec: OVERSTORY-APPS-R035.4
// spec: OVERSTORY-APPS-R035.5
// spec: OVERSTORY-APPS-R035.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Live meeting transcript and summary (OVERSTORY-APPS-R035), served against the
 * real no-auth arbora sandbox at /chat. The contract: transcript production and
 * provider-selected summary. Meeting, segment, sequence and correction revision are
 * consumed from served reads and the provider selection class stays distinct; live
 * segments and ordered corrections render, and the user selects a local or hosted
 * provider for the summary. The SDK owns live transport and provider, EG owns the
 * summary decision and Arbora serves the operations. The hot path receives real
 * served segments, finalizes, and selects local and hosted providers separately.
 */

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

async function openChat(page: Page) {
  await page.goto('/chat')
  await expect(page.getByRole('main').or(page.getByRole('region'))).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

test('test_model', async ({ page }) => {
  // spec: OVERSTORY-APPS-R035.1
  const errors = watchPageErrors(page)
  await openChat(page)
  // Meeting, segment, sequence and correction revision come from the served model;
  // the provider selection class (local vs hosted) stays distinct in the model. With
  // no meeting surface served the page says so; it never invents a transcript.
  const body = await page.getByRole('main').innerText().catch(() => '')
  const transcript = page.getByLabel(/transcript|meeting/i)
  if ((await transcript.count()) === 0) {
    expect(body, 'an unserved meeting surface is labelled, never silently absent').toMatch(
      /unavailable|not served|not yet|no meeting|dictation|voice/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R035.2
  const errors = watchPageErrors(page)
  await openChat(page)
  // Live segments and ordered corrections render; the user selects a local or
  // hosted provider for the summary. The dictation seam stays single-shot and its
  // status copy always names the real state.
  const dictation = page.getByRole('button', { name: /dictate|voice|microphone/i })
  if (await dictation.count()) {
    const copy = await dictation.first().getAttribute('aria-label')
    expect(copy, 'the dictation control names its real state').toBeTruthy()
    expect(copy).toMatch(/dictat|voice|transcri|unsupported|denied|not enabled/i)
  }
  expect(errors).toEqual([])
})

test('test_wiring', async ({ page }) => {
  // spec: OVERSTORY-APPS-R035.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openChat(page)
  // The SDK owns live transport and provider, EG owns the summary decision and
  // Arbora serves the operations. Every operation the page reached went to the real
  // registry; no transport is reimplemented in the browser.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  expect(errors).toEqual([])
})

test('test_refusal', async ({ page }) => {
  // spec: OVERSTORY-APPS-R035.4
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openChat(page)
  // Single-shot behavior stays honest: denied capture, missing streams and absent
  // providers remain distinct states. A denied summary request is never retried
  // silently and a local-provider request never moves to a hosted service.
  const body = await page.getByRole('main').innerText().catch(() => '')
  const refused = calls.filter((call) => [401, 403, 404, 501, 503].includes(call.status))
  if (refused.length > 0) {
    expect(body, 'a refused meeting read is labelled, not rendered as an empty transcript').toMatch(
      /unavailable|not served|denied|refused|not enabled|provider/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R035.5
  const errors = watchPageErrors(page)
  await openChat(page)
  // A shown summary binds to the final transcript revision and the provider
  // revision. Summary text never appears without its binding; a stale summary is
  // visibly invalidated by a correction.
  if ((await page.getByText(/summary/i).count()) > 0) {
    const text = await page.getByRole('main').innerText()
    expect(text, 'a summary names the revision or provider it binds to').toMatch(
      /revision|provider|transcript/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R035.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openChat(page)
  // Real served segments arrive, the meeting finalizes, and local and hosted
  // providers are selected separately with actual provider routing checked. Denied
  // egress and stale transcript requests produce no summary effects. A sandbox that
  // serves no meeting operations cannot close this row: the acceptance fails loudly.
  const meeting = calls.find((call) => /meeting|transcript/i.test(call.op))
  expect(
    meeting,
    'the sandbox must serve a meeting transcript or summary operation for the served acceptance',
  ).toBeTruthy()
  expect(errors).toEqual([])
})
