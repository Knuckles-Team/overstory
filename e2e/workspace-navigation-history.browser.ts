// spec: OVERSTORY-APPS-R046.2.2
import { type Page } from '@playwright/test'
import { expect, test } from './fixtures/checked-test'

// Synthetic responses. They prove browser history and focus, never served authority.
async function serveFleet(page: Page) {
  await page.route('**/auth/session', (route) =>
    route.fulfill({
      json: {
        authenticated: true,
        subject: 'history-reader',
        tenant: 'synthetic',
        webui_role: 'reader',
        roles: ['kg:read'],
        csrf_token: crypto.randomUUID(),
      },
    }),
  )
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    const result = (value: unknown) =>
      route.fulfill({
        json: { ok: true, result: { value }, meta: { registry_digest: 'synthetic', api_version: '1' } },
      })
    if (path === '/api/v1/ops/fleet.status') return result({ children: { catalog: { state: 'up' } } })
    if (path === '/api/v1/ops/fleet.catalog.list')
      return result({
        items: ['search', 'lookup'].map((id) => ({
          id,
          server: 'catalog',
          name: id[0].toUpperCase() + id.slice(1),
          kind: 'tool',
          description: `Synthetic ${id} capability`,
        })),
        next_cursor: null,
      })
    if (path.startsWith('/api/configure')) return route.fulfill({ json: { models: [], builtinTools: [] } })
    if (path === '/api/enhanced/models') return route.fulfill({ json: { models: [], default_id: '' } })
    if (path === '/api/chats') return route.fulfill({ json: [] })
    return route.fulfill({ status: 501, json: { detail: 'Unavailable in synthetic history fixture' } })
  })
  await page.addInitScript(() => localStorage.setItem('overstory.consent-dismissed', 'overstory-consent-v1'))
}

const detail = (page: Page, text: string) =>
  expect(page.getByRole('article', { name: 'Capability detail' })).toContainText(text)

test('deepest_leaf_back_forward', async ({ page }) => {
  await serveFleet(page)
  // The deepest leaf opens from its own address, with no ancestor traversal.
  await page.goto('/workspace/operate?server=catalog&item=search')
  await detail(page, 'Synthetic search capability')
  // Search reaches a sibling leaf. Each leaf is one history entry.
  const before = await page.evaluate(() => history.length)
  await page.keyboard.press('Control+k')
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox', { name: 'Search destinations' }).fill('Lookup')
  await dialog.getByRole('link', { name: 'Capability: Lookup (catalog)' }).focus()
  await page.keyboard.press('Enter')
  await detail(page, 'Synthetic lookup capability')
  await expect(page).toHaveURL(/server=catalog&item=lookup(&|$)/)
  expect(await page.evaluate(() => history.length)).toBe(before + 1)
  // Back and Forward restore each leaf and its address, repeatedly.
  for (let round = 0; round < 3; round += 1) {
    await page.goBack()
    await expect(page).toHaveURL(/server=catalog&item=search(&|$)/)
    await detail(page, 'Synthetic search capability')
    await page.goForward()
    await expect(page).toHaveURL(/server=catalog&item=lookup(&|$)/)
    await detail(page, 'Synthetic lookup capability')
  }
  // A reload on the leaf keeps it. Camera or zoom frames never entered history.
  await page.reload()
  await detail(page, 'Synthetic lookup capability')
  expect(await page.evaluate(() => history.length)).toBe(before + 1)
})
