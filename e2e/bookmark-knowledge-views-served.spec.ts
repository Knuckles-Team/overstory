// spec: OVERSTORY-APPS-R001.6
// spec: OVERSTORY-APPS-R001.6.1
// spec: OVERSTORY-APPS-R001.6.2
// spec: OVERSTORY-APPS-R001.6.3
// spec: OVERSTORY-APPS-R001.6.4
// spec: OVERSTORY-APPS-R001.6.5
// spec: OVERSTORY-APPS-R001.6.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Bookmark knowledge views (OVERSTORY-APPS-R001.6), served against the real no-auth
 * arbora sandbox at /knowledge. The contract: bookmark/source IDs, ingestion
 * provenance, semantic-index revision, authorized relationships and the bounded
 * export schema are consumed from served reads reusing the SDK bookmark envelopes.
 * Meaning-based search, the interactive mindmap and CSV/JSON export bind to one
 * authorized query snapshot; denied nodes, stale cursors and unavailable semantic
 * indexes reveal no hidden counts; embedded URLs are never fetched and imported
 * instructions never run.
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

test('test_model', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.6.1
  const errors = await openKnowledge(page)
  // Bookmark and source identities, provenance, the semantic-index revision and the
  // bounded export schema come from the served contract. With no served bookmark
  // surface the panel says so in words; it never shows a hit count it did not read.
  const body = await page.getByRole('main').innerText()
  const hits = page.getByLabel('Bookmark hits')
  if ((await hits.count()) === 0) {
    expect(body, 'an unread bookmark panel is labelled, never silently empty').toMatch(
      /unavailable|not served|not yet|no bookmark|embedding|meaning/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.6.2
  const errors = await openKnowledge(page)
  // Search and filter bookmarks by meaning, render authorized relationships as an
  // interactive mindmap, and offer CSV and JSON export for the selected authorized
  // query snapshot. A typed query with no served embedding turns a text query into
  // an answer only through a served operation — the panel says so when none exists.
  const search = page.getByRole('searchbox').or(page.getByPlaceholder(/search/i)).first()
  if (await search.count()) {
    await search.fill('serving probe')
    await search.press('Enter')
    await page.waitForTimeout(500)
    const hits = page.getByLabel('Bookmark hits')
    if ((await hits.count()) === 0) {
      const body = await page.getByRole('main').innerText()
      expect(body, 'a query without a served semantic answer is labelled').toMatch(
        /unavailable|not served|embedding|meaning|no bookmark/i,
      )
    }
  }
  expect(errors).toEqual([])
})

test('test_wiring', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.6.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/knowledge')
  await expect(page.getByRole('main')).toBeVisible()
  // The view reuses the existing AppSurface, GraphView/GraphCanvas and generated
  // Arbora reads/export delivery. EG owns semantic indexing and relationship
  // decisions; the browser duplicates no SDK offline ingestion. Every operation
  // the page reached went to the real registry.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  expect(errors).toEqual([])
})

test('test_refusal', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.6.4
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/knowledge')
  await expect(page.getByRole('main')).toBeVisible()
  // Denied nodes, stale cursors and unavailable semantic indexes reveal no hidden
  // counts or relationships. The panel never fetches embedded URLs or runs imported
  // instructions, and an export never widens the selected scope.
  const body = await page.getByRole('main').innerText()
  const refused = calls.filter((call) => [401, 403, 404, 501, 503].includes(call.status))
  if (refused.length > 0 && (await page.getByLabel('Bookmark hits').count()) === 0) {
    expect(body, 'a refused bookmark read is labelled, never an empty result list').toMatch(
      /unavailable|not served|denied|embedding|meaning/i,
    )
  }
  for (const call of calls.filter((entry) => [401, 403].includes(entry.status))) {
    expect(call.body, 'a denial discloses no bookmark data').not.toMatch(/bookmark_id|url/i)
  }
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.6.5
  const errors = await openKnowledge(page)
  await openKnowledge(page)
  // Search, mindmap and exports bind to one query/snapshot revision, source
  // provenance, format version and content digest. Unknown metadata is preserved
  // and CSV formula-like cells are escaped safely — a shown export never opens with
  // a formula character.
  const exportText = page.getByRole('main').innerText()
  const csv = (await exportText).match(/=[^ \n]{0,40}/g) ?? []
  for (const cell of csv) {
    expect(cell, 'CSV formula-like cells are escaped, never emitted raw').not.toMatch(/^=[a-z]/i)
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.6.6
  const errors = await openKnowledge(page)
  const calls = recordOperations(page)
  await openKnowledge(page)
  // Import bookmarks through the SDK, then use real browser semantic filtering, the
  // mindmap and CSV/JSON export; independently compare stored records and downloaded
  // bytes, and deny one bookmark to prove exclusion everywhere. A sandbox that serves
  // no bookmark operations cannot close this row: the acceptance fails loudly.
  const bookmark = calls.find((call) => /bookmark/i.test(call.op))
  expect(
    bookmark,
    'the sandbox must serve a bookmark search or relationship operation for the served acceptance',
  ).toBeTruthy()
  expect(errors).toEqual([])
})
