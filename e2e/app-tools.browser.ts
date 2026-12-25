/** The app of a sample connector shows, reads, and asks before it destroys (OVERSTORY-API-R011.7). */
import { expect, test } from '@playwright/test'

test('a connector app of a basic person reads at once and destroys only after a yes', async ({ page }) => {
  const answers: string[] = []
  page.on('response', async (response) => {
    if (response.url().includes('/api/enhanced/mcp/'))
      answers.push(`${String(response.status())} ${(await response.text()).slice(0, 300)}`)
  })
  await page.goto('/e2e/fixtures/app-tools/index.html')
  const app = page.frameLocator('iframe[title="Sample notes"]')
  const output = app.locator('#out')
  await expect(app.getByRole('heading', { name: 'Sample notes' })).toBeVisible()

  await app.getByRole('button', { name: 'Read notes' }).click()
  await expect(output, answers.join('\n')).toContainText('first note', { timeout: 30_000 })

  const dialog = page.getByRole('dialog')
  await app.getByRole('button', { name: 'Delete notes' }).click()
  await expect(dialog, answers.join('\n')).toContainText('Run delete_notes on sample-notes.')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(output).toHaveText('error You did not approve "delete_notes". Nothing ran.')
  await app.getByRole('button', { name: 'Read notes' }).click()
  await expect(output).toContainText('first note', { timeout: 30_000 })

  await app.getByRole('button', { name: 'Delete notes' }).click()
  await dialog.getByRole('button', { name: 'Confirm' }).click()
  await expect(output, answers.join('\n')).toContainText('deleted', { timeout: 30_000 })
})
