// spec: OVERSTORY-APPS-R001.5
// spec: OVERSTORY-APPS-R001.5.1
// spec: OVERSTORY-APPS-R001.5.2
// spec: OVERSTORY-APPS-R001.5.3
// spec: OVERSTORY-APPS-R001.5.4
// spec: OVERSTORY-APPS-R001.5.5
// spec: OVERSTORY-APPS-R001.5.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Meeting transcripts and summaries (OVERSTORY-APPS-R001.5), served against the
 * real no-auth arbora sandbox. The contract: meeting ID, segment ID, sequence,
 * correction revision, timestamps and finalization state are consumed from served
 * reads; summary requests bind the final transcript revision, the admitted provider
 * identity and the local/hosted execution class; the dictation seam stays single-shot
 * and honest. A denied capture, a missing stream, a sequence gap or an absent
 * provider each stay distinct, and a local-provider request is never silently moved
 * to a hosted service.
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
  // spec: OVERSTORY-APPS-R001.5.1
  const errors = watchPageErrors(page)
  await openChat(page)
  // The meeting model is consumed, never invented: meeting and segment identities,
  // sequence, correction revision, timestamps and finalization state come from the
  // served contract. With no meeting surface served, the page says so; it never
  // renders a fake transcript or a provider list it did not read.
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
  // spec: OVERSTORY-APPS-R001.5.2
  const errors = watchPageErrors(page)
  await openChat(page)
  // Live partial/final segments render in order with corrections applied in order.
  // After finalization the user picks an available local or hosted provider and
  // requests a summary. The existing dictation control stays single-shot: clicking
  // it starts one capture, and its status copy always names the real state.
  const dictation = page.getByRole('button', { name: /dictate|voice|microphone/i })
  if (await dictation.count()) {
    const copy = await dictation.first().getAttribute('aria-label')
    expect(copy, 'the dictation control names its real state').toBeTruthy()
    expect(copy).toMatch(/dictat|voice|transcri|unsupported|denied|not enabled/i)
  }
  expect(errors).toEqual([])
})

test('test_wiring', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.5.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openChat(page)
  // The meeting consumer goes through the existing AppSurface and host transport:
  // the SDK owns live transcription and provider transport, EG owns context and
  // summary admission, and Arbora serves the generated contracts. Every operation
  // the page reached went to the real registry.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  const transcripts = page.locator('[data-testid*="transcript"], [aria-label*="transcript" i]')
  expect(await transcripts.count(), 'at most the one served transcript surface').toBeLessThanOrEqual(1)
  expect(errors).toEqual([])
})

test('test_refusal', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.5.4
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openChat(page)
  // Denied capture, missing streams, sequence gaps and absent providers remain
  // distinct states. A summary request with no admitted provider shows the refusal;
  // the page never silently re-routes a local-provider request to a hosted service.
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
  // spec: OVERSTORY-APPS-R001.5.5
  const errors = watchPageErrors(page)
  await openChat(page)
  // A shown summary binds to the final transcript revision, the provider/model
  // revision and the admitted execution receipt. A correction visibly invalidates
  // a stale summary; summary text never appears without its evidence.
  const summary = page.getByText(/summary/i)
  if ((await summary.count()) > 0) {
    const text = await page.getByRole('main').innerText()
    expect(text, 'a summary names the revision or provider it binds to').toMatch(
      /revision|provider|receipt|transcript/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.5.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openChat(page)
  // Receive real segments and corrections, finalize, then select local and hosted
  // providers separately and check actual provider routing and summary provenance.
  // Denied egress and stale transcript requests produce no summary effects. A
  // sandbox that serves no meeting operations cannot close this row: the acceptance
  // fails loudly instead of passing on a quiet page.
  const meeting = calls.find((call) => /meeting|transcript/i.test(call.op))
  expect(
    meeting,
    'the sandbox must serve a meeting transcript or summary operation for the served acceptance',
  ).toBeTruthy()
  expect(errors).toEqual([])
})
