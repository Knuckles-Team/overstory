import { test, expect } from '@playwright/test'

test.describe('KnowledgeBaseView E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/kb')
  })

  test('shows the article browser and its tabs', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Knowledge Base' })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Search knowledge bases' })).toBeVisible()
    await page.getByRole('tab', { name: 'Concepts' }).click()
    await expect(page.getByRole('tab', { name: 'Concepts' })).toHaveAttribute('aria-selected', 'true')
  })
})
