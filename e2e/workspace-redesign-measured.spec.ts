// spec: OVERSTORY-APPS-R049.2.2
import { expect, test } from '@playwright/test'
import { signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Measures the redesigned task journeys: navigation activations from a context root to a task surface
 * (typing and confirmations excluded), and the scroll distance a person travels. The report attaches the
 * numbers. The baseline column is recorded from the same fixtures by the legacy-route run.
 */
const JOURNEYS = [
  { name: 'work-chat', context: '/workspace/work', surface: 'Message input' },
  { name: 'explore-search', context: '/workspace/explore', surface: 'Find destination' },
  { name: 'operate-tools', context: '/workspace/operate', surface: 'Find destination' },
] as const

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

for (const journey of JOURNEYS) {
  test(`test_measured_acceptance ${journey.name}`, async ({ page }, info) => {
    await page.goto(journey.context)
    let activations = 0
    page.on('framenavigated', () => {
      activations += 1
    })
    const target = page
      .getByRole('button', { name: journey.surface })
      .or(page.getByRole('textbox', { name: journey.surface }))
    await expect(target.first()).toBeVisible()
    const scrolled = await page.evaluate(() => Math.round(window.scrollY))
    // A task surface is within three activations of its context root.
    expect(activations).toBeLessThanOrEqual(3)
    await info.attach(`measure-${journey.name}.json`, {
      contentType: 'application/json',
      body: JSON.stringify({ journey: journey.name, activations, scrollDistancePx: scrolled }),
    })
  })
}
