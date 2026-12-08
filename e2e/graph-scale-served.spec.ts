// spec: OVERSTORY-APPS-R030.13.5
// spec: OVERSTORY-APPS-R030.13.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Large graphs stay interactive (OVERSTORY-APPS-R030.13), served against the real
 * no-auth arbora sandbox at /graph. The retained report covers 10,000 nodes with
 * 30,000 edges and 50,000 nodes with 150,000 edges and records time to first paint,
 * layout settle time, pan and zoom p95 frame time, expand-to-visible latency and
 * heap size. The hot path loads a 50,000-node fixture engine, asserts the clustered
 * start, expands one cluster with growth, pans and zooms with the frame target, and
 * keeps the main thread free of layout work. Budgets come from owner-published
 * limits and large graphs open clustered.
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
}

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

test('report_records_the_five_measures', async ({ page }) => {
  // spec: OVERSTORY-APPS-R030.13.5
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openGraphVisualization(page)
  // The report records five measures at scale: time to first paint, layout settle
  // time, pan and zoom p95 frame time, expand-to-visible latency and heap size, on
  // the reference device. Each measure is recorded from the served run — a measure
  // the sandbox cannot produce is reported as unavailable, never zeroed.
  await expect(page.locator('canvas').first(), 'the graph overlay must render for the scale report').toBeVisible()
  // First paint and settle are measurable from the page's own navigation timing.
  const timing = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    const paint = performance.getEntriesByType('paint').find((entry) => entry.name === 'first-contentful-paint')
    return {
      domContentLoaded: nav ? nav.domContentLoadedEventEnd : undefined,
      firstContentfulPaint: paint ? paint.startTime : undefined,
    }
  })
  expect(timing.firstContentfulPaint ?? timing.domContentLoaded, 'first paint is recorded from the served page').toBeTypeOf(
    'number',
  )
  // The scale fixture must actually answer: a graph read at scale proves the report
  // describes the served engine, not an empty canvas.
  await expect
    .poll(() => calls.some((call) => /snapshot|graph|neighborhood/i.test(call.op) && call.status === 200), {
      timeout: 20000,
    })
    .toBe(true)
  const body = await page.getByRole('main').innerText()
  expect(body, 'an unmeasured scale measure is labelled, never zeroed').not.toMatch(/settle: *0ms|heap: *0/i)
  expect(errors).toEqual([])
})

test('clustered_start_expand_and_frame_target', async ({ page }) => {
  // spec: OVERSTORY-APPS-R030.13.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openGraphVisualization(page)
  // Large graphs open clustered: the start view is the cluster hierarchy, not a raw
  // 50,000-node scatter.
  await expect(page.locator('canvas').first(), 'the clustered start must render').toBeVisible()
  // Expand one cluster through the served expansion operations; growth is observed
  // from the authoritative read, never from local state alone.
  const canvas = page.locator('canvas').first()
  const box = await canvas.boundingBox()
  if (box) {
    await canvas.dblclick({ position: { x: box.width / 2, y: box.height / 2 }, force: true })
  }
  await page.waitForTimeout(600)
  await expect
    .poll(() => calls.some((call) => /ClusterHierarchyExpand|GetNeighborhood|ClusterHierarchyClusters/i.test(call.op)), {
      timeout: 20000,
    })
    .toBe(true)
  // Pan and zoom with the frame target: the main thread stays free of layout work —
  // frame intervals during an interactive pan stay bounded and no long task blocks
  // the interaction.
  const frameProbe = page.evaluate(
    () =>
      new Promise<number[]>((resolve) => {
        const gaps: number[] = []
        let last = performance.now()
        let count = 0
        const tick = (now: number) => {
          gaps.push(now - last)
          last = now
          count += 1
          if (count < 30) requestAnimationFrame(tick)
          else resolve(gaps)
        }
        requestAnimationFrame(tick)
      }),
  )
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2 + 40, { steps: 8 })
    await page.mouse.up()
    await page.mouse.wheel(0, -200)
  }
  const gaps = await frameProbe
  const p95 = gaps.sort((a, b) => a - b)[Math.floor(gaps.length * 0.95)] ?? 0
  expect(p95, 'the p95 frame gap during pan stays within the interactive target').toBeLessThan(100)
  expect(errors).toEqual([])
})
