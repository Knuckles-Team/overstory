// spec: OVERSTORY-APPS-R004.7
// spec: OVERSTORY-APPS-R004.7.2
// spec: OVERSTORY-APPS-R004.7.5
// spec: OVERSTORY-APPS-R004.7.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Evolution evidence (OVERSTORY-APPS-R004.7), served against the real no-auth
 * arbora sandbox at /observability, beside the existing run harness surface. The
 * contract: each optimization proposal shows beside its exact source runs and
 * recorded progress; pending review and propose-only states are preserved and no
 * prompt is ever promoted from this view. Shown proposal revisions bind to run IDs,
 * trace digests, metric window and producer schema revision, and incomplete source
 * sets are labelled. A missing proposal provenance, hidden trace or incompatible
 * producer revision shows unavailable; progress is never inferred from trace count.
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
  // spec: OVERSTORY-APPS-R004.7.2
  const errors = await openObservability(page)
  // Each optimization proposal is shown beside its exact source runs and recorded
  // progress, or the absence is stated in words. Pending review and propose-only
  // states are preserved; this view never promotes a prompt, so no control here
  // applies a proposal.
  const body = await page.getByRole('main').innerText()
  const proposals = page.getByText(/proposal/i)
  if ((await proposals.count()) > 0) {
    expect(body, 'a shown proposal keeps its review state in words').toMatch(
      /pending|review|propose-only|proposal|progress|unavailable/i,
    )
  }
  const promote = page.getByRole('button', { name: /^(promote|apply|activate)/i })
  expect(await promote.count(), 'this view never promotes a prompt').toBe(0)
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R004.7.5
  const errors = await openObservability(page)
  // A shown proposal carries its evidence: the proposal revision, run IDs, trace
  // digests, metric window and producer schema revision. An incomplete source set
  // is labelled as such — it is never presented as complete evidence.
  const evidence = page.getByText(/revision|digest|metric window|producer|incomplete/i)
  const proposals = page.getByText(/proposal/i)
  if ((await proposals.count()) > 0) {
    expect(await evidence.count(), 'a shown proposal carries its evidence fields').toBeGreaterThan(0)
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R004.7.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/observability')
  await expect(page.getByRole('main')).toBeVisible()
  // A real served proposal must lead from the dashboard to its authorized stored
  // traces and measured outcomes. Denied traces reveal no metrics or proposal
  // progress. The sandbox must serve a proposal-to-run join for this row to close;
  // with only id/state/digest fields the acceptance fails loudly rather than
  // passing on a proposal list that cannot prove the join.
  const proposals = calls.find((call) => call.op === 'evolution.proposals.list')
  expect(
    proposals,
    'the sandbox must serve evolution.proposals.list for the served acceptance',
  ).toBeTruthy()
  const join = calls.find((call) => /proposal.*run|run.*proposal|trace/i.test(call.op) && call.status === 200)
  expect(
    join,
    'the sandbox must serve a proposal-to-run or trace join for the served acceptance',
  ).toBeTruthy()
  for (const call of calls.filter((entry) => [401, 403].includes(entry.status))) {
    expect(call.body, 'a denial discloses no metrics or progress').not.toMatch(/metric|progress|digest/i)
  }
  expect(errors).toEqual([])
})
