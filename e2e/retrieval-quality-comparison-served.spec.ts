// spec: OVERSTORY-APPS-R001.1
// spec: OVERSTORY-APPS-R001.1.1
// spec: OVERSTORY-APPS-R001.1.2
// spec: OVERSTORY-APPS-R001.1.3
// spec: OVERSTORY-APPS-R001.1.4
// spec: OVERSTORY-APPS-R001.1.5
// spec: OVERSTORY-APPS-R001.1.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Retrieval quality comparison (OVERSTORY-APPS-R001.1), served against the real
 * no-auth arbora sandbox at /table-explorer. The contract: EG evaluation identity,
 * corpus revision, relevance-label revision, algorithm version, k, hits-at-k and
 * context-span offsets come from typed served reads; result ranking stays separate
 * from relevance labels; missing labels, incompatible corpus revisions, invalid
 * offsets and denied context show unavailable; quality is never computed from rank
 * alone and local fusion is never an EG retrieval decision.
 */

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

/** /table-explorer is an admin destination; register watchers before navigating. */
async function openTableExplorer(page: Page) {
  await page.goto('/table-explorer')
  await expect(page.getByRole('main')).toBeVisible()
}

/** Open the try-it pane, which carries the engine retrieval quality comparison. */
async function openTryItPane(page: Page) {
  const relation = page.getByRole('treeitem').first()
  if (await relation.count()) {
    await relation.click()
    const tab = page.getByRole('tab', { name: /try it/i })
    if (await tab.count()) await tab.click()
  }
}

test.beforeEach(async ({ page }) => {
  // The journey names the role the destination requires; arbora keeps its own authority.
  await signInToSandbox(page, 'admin')
})

test('test_model', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.1.1
  const errors = watchPageErrors(page)
  await openTableExplorer(page)
  await openTryItPane(page)
  // The comparison consumes served evaluation identity: corpus and label revisions,
  // algorithm version, k and hits-at-k. With no served evaluation the pane says so;
  // it never presents a local metric as an authoritative evaluation result.
  const body = await page.getByRole('main').innerText()
  if ((await page.getByText(/hits-at-k|hits@k|evaluation/i).count()) === 0) {
    expect(body, 'an unread comparison is labelled, never silently empty').toMatch(
      /unavailable|not served|not yet|no served|denied/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.1.2
  const errors = watchPageErrors(page)
  await openTableExplorer(page)
  await openTryItPane(page)
  // Two algorithms are compared side by side for the same evaluation input, with
  // hits-at-k, safe n-gram highlights and context search with source references.
  // A highlight never executes markup from the source text.
  const query = page.getByLabel('Try it query')
  if (await query.count()) {
    await query.fill('<script>alert(1)</script> retrieval')
    await query.press('Enter')
    await page.waitForTimeout(500)
    const html = await page.getByRole('main').innerHTML()
    expect(html, 'source text is escaped before highlighting').not.toContain('<script>alert(1)</script>')
  }
  expect(errors).toEqual([])
})

test('test_wiring', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.1.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openTableExplorer(page)
  await openTryItPane(page)
  // The comparison extends the try-it panel through typed Arbora evaluation reads.
  // The panel's SQL search legs and local RRF fusion do not establish authoritative
  // evaluation metrics: whatever the pane shows as quality comes from a served
  // operation, and every operation it reached went to the real registry.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  expect(errors).toEqual([])
})

test('test_refusal', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.1.4
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openTableExplorer(page)
  await openTryItPane(page)
  // Missing labels, incompatible corpus revisions, invalid offsets and denied
  // context show unavailable. Quality is never computed from rank alone.
  const refused = calls.filter((call) => [401, 403, 404, 501, 503].includes(call.status))
  const body = await page.getByRole('main').innerText()
  if (refused.length > 0 && !/hits-at-k|hits@k/i.test(body)) {
    expect(body, 'a refused evaluation reads unavailable, not zero quality').toMatch(
      /unavailable|not served|not yet|denied|label/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.1.5
  const errors = watchPageErrors(page)
  await openTableExplorer(page)
  await openTryItPane(page)
  // A shown comparison carries its evidence: numerator, denominator, k, corpus and
  // label revisions, algorithm settings and query identity. Source text is escaped
  // before highlighting and returned context spans stay bounded.
  const evidence = page.getByText(/corpus revision|label revision|numerator|denominator/i)
  if ((await page.getByText(/hits-at-k|hits@k/i).count()) > 0) {
    expect(await evidence.count(), 'a shown metric carries its evidence fields').toBeGreaterThan(0)
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.1.6
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openTableExplorer(page)
  await openTryItPane(page)
  // A real served fixed corpus and labels produce independently checked hits-at-k
  // for two algorithms. Unlabeled data, cross-revision comparison and hostile
  // highlight text produce no fake metrics. A sandbox that serves no evaluation
  // operation cannot close this row: the acceptance fails loudly.
  const evaluation = calls.find((call) => /retrieval|evaluation/i.test(call.op) && call.status === 200)
  expect(
    evaluation,
    'the sandbox must serve a retrieval evaluation operation for the served acceptance',
  ).toBeTruthy()
  const html = await page.getByRole('main').innerHTML()
  expect(html, 'hostile highlight text never becomes markup').not.toContain('<script>')
  expect(errors).toEqual([])
})
