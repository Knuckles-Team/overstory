// spec: OVERSTORY-IDE-R001.8
import { expect, test, type Page } from '@playwright/test'

/**
 * Served acceptance of the native IDE page (OVERSTORY-IDE-R001.8). It opens `/ide`, picks a workspace, edits and saves a
 * file and reads the assistant context the editor published. It then provokes the refusals the page words: an untrusted
 * workspace, a foreign workspace, an anonymous visitor, another tenant's workspace and a stale save. It intercepts no
 * network request and stubs no identity response in the browser: the answers come from the served stack behind the page.
 * Run against `e2e/fixtures/ide-stub/server.mjs` by default; a real workspace host serves the same journey.
 */

const PRINCIPAL = 'ide-stub'
const KEY = `overstory.ide.workspace.${PRINCIPAL}`

async function openWorkspace(page: Page, repository: string) {
  await page.getByRole('combobox', { name: 'Workspace' }).click()
  await page.getByRole('option', { name: new RegExp(repository) }).click()
  await expect(page.getByLabel('Workspace status')).toContainText(repository)
}

async function openTerminal(page: Page) {
  await page.locator('.ide-status-panel').click()
  await page.getByRole('button', { name: 'New terminal' }).click()
}

async function editReadme(page: Page, text: string) {
  await page.locator('.ide-tree [data-path="README.md"]').click()
  const content = page.locator('.cm-content')
  await expect(content).toContainText('# widgets')
  await content.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(text)
}

async function stubContexts(page: Page): Promise<{ active_file: string | null; dirty: string[] }[]> {
  return (await page.request.get('/__stub/contexts')).json()
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
  await page.goto('/ide')
})

test('served_journey_and_the_five_refusals', async ({ page }) => {
  // The journey: open a workspace, edit and save a file, and read the context the assistant sees.
  await openWorkspace(page, 'acme/widgets')
  for (const fact of ['main', 'local', 'Ready', 'Trusted'])
    await expect(page.getByLabel('Workspace status')).toContainText(fact)
  await editReadme(page, 'saved by the browser')
  await expect
    .poll(async () =>
      (await stubContexts(page)).some((c) => c.active_file === 'README.md' && c.dirty.includes('README.md')),
    )
    .toBe(true)
  await page.keyboard.press('Control+s')
  await expect
    .poll(async () => (await (await page.request.get('/__stub/file?path=README.md')).json()).content)
    .toContain('saved by the browser')
  await expect
    .poll(async () => (await stubContexts(page)).some((c) => c.active_file === 'README.md' && c.dirty.length === 0))
    .toBe(true)

  // FILE_CONFLICT: another writer changed the file, so the stale save meets the precondition.
  await editReadme(page, ' and again')
  await page.request.get('/__stub/touch?path=README.md')
  await page.keyboard.press('Control+s')
  await expect(page.getByText(/FILE_CONFLICT/).first()).toBeVisible()

  // WORKSPACE_TRUST_REQUIRED: an untrusted workspace shows the trust prompt, and a terminal is refused in words.
  await openWorkspace(page, 'acme/unknown')
  await expect(page.getByRole('region', { name: 'Workspace trust' })).toContainText('acme/unknown')
  await openTerminal(page)
  await expect(page.getByText(/WORKSPACE_TRUST_REQUIRED/).first()).toBeVisible()
  await expect(page.getByRole('alert', { name: 'Elevation needed' })).toContainText('WORKSPACE_TRUST_REQUIRED')

  // TERMINAL_ELEVATION_REQUIRED: a foreign workspace needs an elevation lease before a terminal opens.
  await openWorkspace(page, 'other/shared')
  await openTerminal(page)
  await expect(page.getByRole('alert', { name: 'Elevation needed' })).toContainText('TERMINAL_ELEVATION_REQUIRED')
  await expect(page.getByRole('link', { name: 'Request elevation' })).toHaveAttribute('href', '/elevation')

  // WORKSPACE_NOT_FOUND: another tenant's workspace is never listed, and a stale choice of it is refused.
  await page.evaluate(([key]) => sessionStorage.setItem(key, 'w-theirs'), [KEY])
  await page.reload()
  await expect(page.getByRole('alert').filter({ hasText: 'WORKSPACE_NOT_FOUND' })).toBeVisible()
  await expect(page.getByLabel('Workspace status')).toHaveCount(0)

  // WORKSPACE_ANONYMOUS_REFUSED: an anonymous caller reaches no workspace operation.
  await page.context().addCookies([{ name: 'ide-anonymous', value: '1', url: 'http://127.0.0.1:5209' }])
  await page.reload()
  await expect(page.getByRole('alert').filter({ hasText: 'WORKSPACE_ANONYMOUS_REFUSED' })).toBeVisible()
  await expect(page.locator('.ide-tree')).toHaveCount(0)

  // The trace holds no credential: nothing the page stored carries the session token.
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
  expect(stored).not.toMatch(/csrf|bearer|token/i)
})
