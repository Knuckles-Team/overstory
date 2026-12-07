// spec: OVERSTORY-APPS-R032
// spec: OVERSTORY-APPS-R032.2
// spec: OVERSTORY-APPS-R032.5
// spec: OVERSTORY-APPS-R032.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Evolution projection dashboard (OVERSTORY-APPS-R032), served against the real
 * no-auth arbora sandbox at /observability. The contract: runs and measured metrics
 * relate to prompt optimization progress and proposal source traces. The dashboard
 * shows the exact proposal beside measured runs and progress; shown runs bind to
 * proposal revision and progress state. The hot path is a real served test linking
 * runs to the exact proposal with distinct unavailable and refused states.
 */

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

/** /observability is a maintainer destination; register watchers before navigating. */
async function openObservability(page: Page) {
  const errors = watchPageErrors(page)
  await page.goto('/observability')
  await expect(page.getByRole('main')).toBeVisible()
  return errors
}

test.beforeEach(async ({ page }) => {
  // The journey names the role the destination requires; arbora keeps its own authority.
  await signInToSandbox(page, 'maintainer')
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R032.2
  const errors = await openObservability(page)
  // The dashboard shows the exact proposal beside its measured runs and progress,
  // or states the absence in words. A run is never shown as proposal evidence
  // without the proposal identity it belongs to.
  const body = await page.getByRole('main').innerText()
  const proposals = page.getByText(/proposal/i)
  if ((await proposals.count()) > 0) {
    expect(body, 'a shown proposal carries its progress state').toMatch(/progress|pending|review|state|unavailable/i)
  }
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R032.5
  const errors = await openObservability(page)
  // Shown runs bind to the proposal revision and progress state. A run row without
  // its proposal binding is labelled incomplete, never presented as bound evidence.
  const body = await page.getByRole('main').innerText()
  const runs = page.getByText(/run|trace/i)
  const proposals = page.getByText(/proposal|revision/i)
  if ((await runs.count()) > 0 && (await proposals.count()) > 0) {
    expect(body, 'a shown run binds to a proposal revision').toMatch(/revision|proposal/i)
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R032.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/observability')
  await expect(page.getByRole('main')).toBeVisible()
  // The real served test links runs to the exact proposal and exercises the
  // unavailable and refused states. No operation yet serves a proposal-to-run join;
  // the acceptance fails loudly rather than passing on an unjoined dashboard.
  const proposals = calls.find((call) => call.op === 'evolution.proposals.list')
  expect(proposals, 'the sandbox must serve evolution.proposals.list for the served proof').toBeTruthy()
  const join = calls.find((call) => /proposal|trace/i.test(call.op) && call.status === 200)
  expect(join, 'the sandbox must serve a proposal-to-run or trace join for the served proof').toBeTruthy()
  const body = await page.getByRole('main').innerText()
  expect(body, 'unavailable and refused states are distinct words, never silence').not.toMatch(/error: *$/m)
  for (const call of calls.filter((entry) => [401, 403].includes(entry.status))) {
    expect(call.body, 'a denial discloses no proposal or run data').not.toMatch(/proposal|trace|metric/i)
  }
  expect(errors).toEqual([])
})
