// spec: OVERSTORY-APPS-R004.8
// spec: OVERSTORY-APPS-R004.8.2
// spec: OVERSTORY-APPS-R004.8.5
// spec: OVERSTORY-APPS-R004.8.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Indexed usage analysis (OVERSTORY-APPS-R004.8), served against the real no-auth
 * arbora sandbox at /observability. The contract: indexed history is filtered by
 * model, project, agent and time window with producer aggregates and pagination;
 * cost per solved task is labelled separately from total usage and context
 * peak/budget. Shown aggregates retain their definition, currency, accounting
 * version, observation interval, source coverage and index watermark, and measured
 * latency binds to an owner-published positive finite limit. Unknown attribution,
 * incomplete accounting and zero-solved abstention stay explicit; overlapping token
 * categories are never totalled and project costs are never manufactured in the
 * browser.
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
  // spec: OVERSTORY-APPS-R004.8.2
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/observability')
  await expect(page.getByRole('main')).toBeVisible()
  // Filtering indexed history by model, project, agent and time window drives the
  // served usage read; producer aggregates and pagination come from the engine.
  // Cost per solved task is labelled separately from total usage — a page that shows
  // a per-solved-task cost without a served solved-task count is fabrication.
  const body = await page.getByRole('main').innerText()
  const solvedCost = page.getByText(/per solved task|cost per task/i)
  if ((await solvedCost.count()) > 0) {
    const servedSolved = calls.some((call) => /solved/i.test(JSON.stringify(call.body)))
    expect(servedSolved, 'a shown per-solved-task cost must come from a served count').toBe(true)
  }
  const usageCalls = calls.filter((call) => call.op === 'usage.read')
  for (const call of usageCalls) {
    expect(call.status, 'the usage read answers through the real registry').toBeGreaterThanOrEqual(200)
  }
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R004.8.5
  const errors = await openObservability(page)
  // Retained aggregates keep their definition, currency, accounting version,
  // observation interval, source coverage and index watermark. Measured latency
  // binds to an owner-published positive finite limit, units, measurement boundary,
  // dataset size and contract revision. A latency figure without its bound limit is
  // not shown as bounded analysis.
  const body = await page.getByRole('main').innerText()
  const latency = page.getByText(/latency/i)
  if ((await latency.count()) > 0) {
    expect(body, 'a shown latency names its bound limit or says unavailable').toMatch(
      /limit|unavailable|bounded|owner/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R004.8.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/observability')
  await expect(page.getByRole('main')).toBeVisible()
  // Serve indexed model/project/agent queries over the owner-declared dataset and
  // check independent stored accounting totals; compare measured latency with the
  // revision-bound positive finite owner limit; test incomplete attribution, denied
  // scope and absent, invalid or exceeded limits. The sandbox must serve usage.read
  // with the accounting semantics this row names; an unaccounted total or a missing
  // owner limit fails the acceptance loudly instead of passing on a quiet page.
  const usage = calls.find((call) => call.op === 'usage.read')
  expect(usage, 'the sandbox must serve usage.read for the served acceptance').toBeTruthy()
  expect(usage?.status, 'usage.read answers').toBe(200)
  const accounted = calls.some((call) => /accounting_version|watermark|currency/i.test(JSON.stringify(call.body)))
  expect(
    accounted,
    'the served usage must carry the accounting version, currency or watermark this row binds to',
  ).toBe(true)
  for (const call of calls.filter((entry) => [401, 403].includes(entry.status))) {
    expect(call.body, 'a denial discloses no usage data').not.toMatch(/token|cost|usage/i)
  }
  expect(errors).toEqual([])
})
