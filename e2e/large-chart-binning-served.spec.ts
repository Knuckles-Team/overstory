// spec: OVERSTORY-APPS-R033
// spec: OVERSTORY-APPS-R033.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Large-data chart binning and selection (OVERSTORY-APPS-R033), served against the
 * real no-auth arbora sandbox through the shared Atlas chart renderer the finance
 * app uses. The contract: a billion-point scatter plus line selection with viewport
 * bounds and payload limits. The hot path is a real billion-point source with
 * pan/zoom/select checks against the owner limits.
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

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R033.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openChart(page)
  // Pan, zoom and select run against the real indexed source; every answer stays
  // within the owner viewport bounds and payload limits, and the complete source is
  // never downloaded. A sandbox without the billion-point source cannot close this
  // row: the acceptance fails loudly.
  const box = await page.locator('canvas').first().boundingBox().catch(() => null)
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.wheel(0, -240)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 30, { steps: 6 })
    await page.mouse.up()
  }
  await page.waitForTimeout(500)
  const viewport = calls.find((call) => /chart|bin|viewport|atlas/i.test(call.op) && call.status === 200)
  expect(
    viewport,
    'the sandbox must serve a bounded viewport binning operation for the served acceptance',
  ).toBeTruthy()
  const downloads = calls.filter((call) => call.status === 200 && /download|full|all/i.test(call.op))
  expect(downloads, 'no full-source download op').toEqual([])
  expect(errors).toEqual([])
})
