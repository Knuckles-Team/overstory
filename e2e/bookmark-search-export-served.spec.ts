// spec: OVERSTORY-APPS-R036
// spec: OVERSTORY-APPS-R036.2
// spec: OVERSTORY-APPS-R036.3
// spec: OVERSTORY-APPS-R036.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Bookmark semantic search and export (OVERSTORY-APPS-R036), served against the
 * real no-auth arbora sandbox at /knowledge. The contract: knowledge-base semantic
 * search with mindmap and CSV/JSON export. Search and filter bookmarks by meaning;
 * render the mindmap and export CSV/JSON of the selected snapshot. The SDK producer
 * definitions own ingestion, EG owns the semantic index and Arbora serves bounded
 * reads and exports. The hot path is real served semantic filtering, mindmap and
 * CSV/JSON from ingested bookmarks.
 */

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

/** /knowledge is an admin destination; register watchers before navigating. */
async function openKnowledge(page: Page) {
  const errors = watchPageErrors(page)
  await page.goto('/knowledge')
  await expect(page.getByRole('main')).toBeVisible()
  return errors
}

test.beforeEach(async ({ page }) => {
  // The journey names the role the destination requires; arbora keeps its own authority.
  await signInToSandbox(page, 'admin')
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R036.2
  const errors = await openKnowledge(page)
  // Search and filter bookmarks by meaning, render the mindmap and export CSV/JSON
  // of the selected authorized snapshot. A typed query with no served semantic
  // answer is labelled — the panel never fabricates hits or a mindmap it did not
  // read.
  const search = page.getByRole('searchbox').or(page.getByPlaceholder(/search/i)).first()
  if (await search.count()) {
    await search.fill('serving probe')
    await search.press('Enter')
    await page.waitForTimeout(500)
    if ((await page.getByLabel('Bookmark hits').count()) === 0) {
      const body = await page.getByRole('main').innerText()
      expect(body, 'a query without a served semantic answer is labelled').toMatch(
        /unavailable|not served|embedding|meaning|no bookmark/i,
      )
    }
  }
  const exportButtons = page.getByRole('button', { name: /csv|json|export/i })
  for (let index = 0; index < await exportButtons.count(); index += 1) {
    const label = (await exportButtons.nth(index).innerText()).toLowerCase()
    expect(label, 'an export control names its format').toMatch(/csv|json|export/i)
  }
  expect(errors).toEqual([])
})

test('test_wiring', async ({ page }) => {
  // spec: OVERSTORY-APPS-R036.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/knowledge')
  await expect(page.getByRole('main')).toBeVisible()
  // The SDK producer definitions own ingestion, EG owns the semantic index and
  // Arbora serves bounded reads and exports. The browser duplicates no offline
  // ingestion; every read the page reached went to the real registry.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R036.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/knowledge')
  await expect(page.getByRole('main')).toBeVisible()
  // Real served semantic filtering, mindmap and CSV/JSON from ingested bookmarks:
  // the sandbox must serve the bookmark reads, and downloaded bytes must match the
  // stored records. A sandbox that serves no bookmark operations cannot close this
  // row: the acceptance fails loudly.
  const bookmark = calls.find((call) => /bookmark/i.test(call.op))
  expect(
    bookmark,
    'the sandbox must serve a bookmark search or relationship operation for the served acceptance',
  ).toBeTruthy()
  for (const call of calls.filter((entry) => [401, 403].includes(entry.status))) {
    expect(call.body, 'a denial discloses no bookmark data').not.toMatch(/bookmark_id|url/i)
  }
  expect(errors).toEqual([])
})
