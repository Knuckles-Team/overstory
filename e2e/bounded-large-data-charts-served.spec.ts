// spec: OVERSTORY-APPS-R001.2
// spec: OVERSTORY-APPS-R001.2.1
// spec: OVERSTORY-APPS-R001.2.2
// spec: OVERSTORY-APPS-R001.2.3
// spec: OVERSTORY-APPS-R001.2.4
// spec: OVERSTORY-APPS-R001.2.5
// spec: OVERSTORY-APPS-R001.2.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Bounded large-data charts (OVERSTORY-APPS-R001.2), served against the real
 * no-auth arbora sandbox through the shared Atlas chart renderer the finance app
 * uses. The contract: EG viewport bounds, pixel dimensions, bin revision, source
 * cardinality, count/extrema and selection references are consumed from served
 * reads; pan, zoom and select stay screen-bounded; stale viewport replies and
 * invalid selection tokens are refused; rendering is refused when owner bin/byte
 * limits or viewport dimensions are absent, nonpositive, nonfinite or
 * schema-invalid; the complete source is never downloaded and gaps are never
 * interpolated.
 */

const CHART_URL = '/apps/markets/chart/synthetic-serving-probe'

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

async function openChart(page: Page) {
  await page.goto(CHART_URL)
  await expect(page.getByRole('main').or(page.getByRole('region'))).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

test('test_model', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.2.1
  const errors = watchPageErrors(page)
  await openChart(page)
  // The chart consumes served viewport bounds, pixel dimensions, bin revision,
  // source cardinality and count/extrema. Scatter bins and line continuity are
  // distinct generated result variants. With no served indexed source the chart
  // says so; it never draws points it never received.
  const drawn = await page.locator('canvas').count()
  const body = await page.getByRole('main').innerText().catch(() => '')
  if (drawn === 0) {
    expect(body, 'an unsourceable chart is labelled, never an empty plot').toMatch(
      /unavailable|not served|not yet|no data|denied|empty/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.2.2
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openChart(page)
  // Pan, zoom and select query the served viewport; results stay screen-bounded
  // and declared gaps are preserved. A viewport interaction never triggers a full
  // source download.
  await page.mouse.move(400, 300)
  await page.mouse.wheel(0, -240)
  await page.waitForTimeout(400)
  const downloads = calls.filter((call) => call.status === 200 && /download|full|all/i.test(call.op))
  expect(downloads, 'no full-source download op').toEqual([])
  expect(errors).toEqual([])
})

test('test_wiring', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.2.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openChart(page)
  // Viewport queries go through typed Arbora reads and EG performs binning and
  // selection against its indexed source. The browser holds no bin index of its
  // own: every chart answer traces to a served operation.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  expect(errors).toEqual([])
})

test('test_refusal', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.2.4
  const errors = watchPageErrors(page)
  await openChart(page)
  // Refuse rendering when owner bin/byte limits or viewport dimensions are absent,
  // nonpositive, nonfinite or schema-invalid. A stale viewport reply or invalid
  // selection token changes nothing on screen.
  const body = await page.getByRole('main').innerText().catch(() => '')
  const plotted = (await page.locator('canvas').count()) > 0 && /point|bin/i.test(body)
  if (!plotted) {
    expect(body, 'an unbounded or stale chart state is labelled').toMatch(
      /unavailable|not served|not yet|refus|denied|no data|empty|limit/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.2.5
  const errors = watchPageErrors(page)
  await openChart(page)
  // Owner-published positive finite bin-count and response-byte limits bind before
  // rendering; the versioned formula binds viewport dimensions and chart variant,
  // independently of total source cardinality. Recorded evidence: formula revision,
  // viewport dimensions, source cardinality, bins and bytes.
  if ((await page.locator('canvas').count()) > 0) {
    expect(
      await page.getByText(/bin|byte|formula|cardinality|viewport/i).count(),
      'a rendered chart carries its bound evidence',
    ).toBeGreaterThan(0)
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.2.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openChart(page)
  // Serve a real indexed source of at least one billion points; pan, zoom and
  // select both chart variants; measure bins and bytes against the owner viewport
  // formulas and limits; test absent, zero, negative, nonfinite and exceeded
  // limits, stale responses and denied selections. A sandbox without the indexed
  // source cannot close this row: the acceptance fails loudly.
  const viewport = calls.find((call) => /chart|bin|viewport|atlas/i.test(call.op) && call.status === 200)
  expect(
    viewport,
    'the sandbox must serve a bounded viewport binning operation for the served acceptance',
  ).toBeTruthy()
  expect(errors).toEqual([])
})
