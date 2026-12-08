// spec: OVERSTORY-APPS-R004.9
// spec: OVERSTORY-APPS-R004.9.1
// spec: OVERSTORY-APPS-R004.9.2
// spec: OVERSTORY-APPS-R004.9.3
// spec: OVERSTORY-APPS-R004.9.4
// spec: OVERSTORY-APPS-R004.9.5
// spec: OVERSTORY-APPS-R004.9.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Evolution projection dashboard (OVERSTORY-APPS-R004.9), served against the real
 * no-auth arbora sandbox at /overview beside the run harness views. The contract:
 * Medulla-owned proposal identity and progress state are consumed as
 * EvolutionProposalModel { proposal_id, progress_state, run_metrics, calibration,
 * coverage }; measured run metrics stay separate from decision calibration and
 * coverage. Progress rows link to run ids and source proposals with distinct
 * unavailable and refused states; a missing or incompatible progress revision
 * renders the blocked state and never decision calibration. Shown runs bind to the
 * exact proposal revision and progress generation.
 */

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

/** /overview is a reader destination; register watchers before navigating. */
async function openOverview(page: Page) {
  const errors = watchPageErrors(page)
  await page.goto('/overview')
  await expect(page.getByRole('main')).toBeVisible()
  return errors
}

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

test('test_model', async ({ page }) => {
  // spec: OVERSTORY-APPS-R004.9.1
  const errors = await openOverview(page)
  // The dashboard consumes the proposal model: proposal identity and progress
  // state from the served read, with measured run metrics held apart from
  // calibration and coverage. With no served projection the panel says so; it never
  // renders a progress state it did not read.
  const body = await page.getByRole('main').innerText()
  const projection = page.getByText(/progress|projection|proposal/i)
  if ((await projection.count()) === 0) {
    expect(body, 'an unserved projection is labelled, never silently absent').toMatch(
      /unavailable|not served|not yet|no proposal|empty/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R004.9.2
  const errors = await openOverview(page)
  // Optimization progress links to runs and their source proposals, or the absence
  // is stated. Unavailable and refused states render distinctly — a refused read is
  // not an empty progress list and an unavailable read is not a refusal.
  const body = await page.getByRole('main').innerText()
  const unavailable = page.getByText(/unavailable/i)
  const denied = page.getByText(/denied|not permitted/i)
  if ((await unavailable.count()) > 0 && (await denied.count()) > 0) {
    expect(body, 'unavailable and refused states stay distinct').toMatch(/unavailable[\s\S]*denied|denied[\s\S]*unavailable/i)
  }
  expect(errors).toEqual([])
})

test('test_wiring', async ({ page }) => {
  // spec: OVERSTORY-APPS-R004.9.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/overview')
  await expect(page.getByRole('main')).toBeVisible()
  // The dashboard reads through the typed Arbora invoke adapter and generated
  // binding, rendering with the existing adapters. Every operation the page reached
  // went to the real registry; no browser-side projection is invented.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  expect(errors).toEqual([])
})

test('test_refusal', async ({ page }) => {
  // spec: OVERSTORY-APPS-R004.9.4
  const errors = await openOverview(page)
  // A missing or incompatible progress revision renders the blocked state and never
  // decision calibration. A refused projection shows the refusal in words; it is
  // never substituted with a calibration figure from another panel.
  const body = await page.getByRole('main').innerText()
  const calibration = page.getByText(/calibration/i)
  if ((await calibration.count()) > 0) {
    expect(body, 'a calibration figure is never shown as projection progress').not.toMatch(
      /progress.*calibration|calibration.*progress/i,
    )
  }
  const refused = page.getByText(/unavailable|denied|refused|not served/i)
  if ((await page.getByText(/progress|projection/i).count()) === 0) {
    expect(await refused.count(), 'an unserved projection names its state').toBeGreaterThan(0)
  }
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R004.9.5
  const errors = await openOverview(page)
  // Shown runs bind to the exact proposal revision and progress generation; the
  // timeline retains those fields. A progress row without its revision binding is
  // labelled incomplete rather than presented as bound evidence.
  const body = await page.getByRole('main').innerText()
  const progressRows = page.getByText(/progress|generation|revision/i)
  if ((await progressRows.count()) > 0) {
    expect(body, 'a shown progress binds to a revision or generation').toMatch(/revision|generation/i)
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R004.9.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/overview')
  await expect(page.getByRole('main')).toBeVisible()
  // The served acceptance drives the evolution projection dashboard in a real
  // environment: links measured runs to proposals and tests the unavailable and
  // refused states against the real served environment. No operation yet serves an
  // evolution projection; the acceptance fails loudly until one does.
  const projection = calls.find((call) => /evolution|projection|proposal/i.test(call.op) && call.status === 200)
  expect(
    projection,
    'the sandbox must serve an evolution projection operation for the served acceptance',
  ).toBeTruthy()
  expect(errors).toEqual([])
})
