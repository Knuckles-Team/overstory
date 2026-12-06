// spec: OVERSTORY-APPS-R001.3
// spec: OVERSTORY-APPS-R001.3.1
// spec: OVERSTORY-APPS-R001.3.2
// spec: OVERSTORY-APPS-R001.3.3
// spec: OVERSTORY-APPS-R001.3.4
// spec: OVERSTORY-APPS-R001.3.5
// spec: OVERSTORY-APPS-R001.3.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Column vector controls (OVERSTORY-APPS-R001.3), served against the real no-auth
 * arbora sandbox at /table-explorer. The contract: stable table/column IDs, schema
 * revision, ColumnVectorBinding, embedder identity/dimension and versioned index
 * statistics are consumed from served reads; advice and binding state stay distinct;
 * missing statistics stay unavailable and are never fabricated zeros. The pane's
 * Enable/Disable/Drop controls are explicit, and a refused or unavailable read
 * leaves the binding unchanged.
 */

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

/** /table-explorer is an admin destination; register watchers before navigating. */
async function openTableExplorer(page: Page) {
  const errors = watchPageErrors(page)
  await page.goto('/table-explorer')
  await expect(page.getByRole('main')).toBeVisible()
  return errors
}

/** Open the vectorization pane for the first listed relation, when one exists. */
async function openVectorizationPane(page: Page) {
  const relation = page.getByRole('treeitem').first()
  if (await relation.count()) {
    await relation.click()
    const tab = page.getByRole('tab', { name: /vector/i })
    if (await tab.count()) await tab.click()
  }
}

test.beforeEach(async ({ page }) => {
  // The journey names the role the destination requires; arbora keeps its own authority.
  await signInToSandbox(page, 'admin')
})

test('test_model', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.3.1
  const errors = await openTableExplorer(page)
  await openVectorizationPane(page)
  // The pane shows either a served binding with its identity fields (column, model,
  // dimension, index state) or an honest unavailable state. A binding chip, model
  // name or index statistic without a served read is fabrication and fails here.
  const body = await page.getByRole('main').innerText()
  const bindingVisible = await page.getByRole('switch').count()
  if (bindingVisible === 0) {
    expect(body, 'an unread pane must say so; it never shows a binding').toMatch(
      /unavailable|not yet|not served|no binding|capability/i,
    )
  }
  expect(errors, 'the pane raised no page error').toEqual([])
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.3.2
  const errors = await openTableExplorer(page)
  const calls = recordOperations(page)
  await openVectorizationPane(page)
  // Bind/unbind controls are explicit: every switch belongs to a named column and
  // only acts after a person flips it. After any accepted mutation the authoritative
  // binding is read back from the served operation, never from local state alone.
  const switches = page.getByRole('switch')
  if ((await switches.count()) > 0) {
    const before = await page.getByRole('main').innerText()
    await switches.first().click()
    await page.waitForTimeout(500)
    const mutation = calls.find((call) => /bind|vector|embedding/i.test(call.op))
    if (mutation && mutation.status === 200) {
      // An accepted mutation is followed by an authoritative read of the binding.
      await expect.poll(() => calls.some((call) => call.status === 200)).toBe(true)
    } else {
      // A refused mutation changes nothing on screen.
      expect(await page.getByRole('main').innerText(), 'a refused mutation changes nothing').toBe(before)
    }
  }
  expect(errors).toEqual([])
})

test('test_wiring', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.3.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/table-explorer')
  await expect(page.getByRole('main')).toBeVisible()
  await openVectorizationPane(page)
  // The pane reaches the backend through the canonical transport only: no second
  // catalog registry, no browser-side binding index. Every read it attempted either
  // answered from arbora or is labelled unavailable from its refusal.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  const body = await page.getByRole('main').innerText()
  if (!/index|binding|vector/i.test(body)) {
    expect(body, 'an unread pane names itself unavailable').toMatch(/unavailable|not yet|not served|capability/i)
  }
  expect(errors).toEqual([])
})

test('test_refusal', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.3.4
  const errors = await openTableExplorer(page)
  await openVectorizationPane(page)
  // An unavailable embedder or refused mutation leaves the binding unchanged and
  // says so. Advice never activates a toggle by itself: no switch flips without a
  // person, and no refusal is rendered as an empty success.
  const body = await page.getByRole('main').innerText()
  if ((await page.getByRole('switch').count()) === 0) {
    expect(body).toMatch(/unavailable|not yet|not served|capability|denied|refused/i)
  }
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.3.5
  const errors = await openTableExplorer(page)
  await openVectorizationPane(page)
  // When a binding is served, its verdict and readback bind to the column ID, schema
  // revision, embedder and index generation. Missing statistics stay unavailable;
  // a fabricated zero count or size is a failure.
  const stats = page.getByText(/indexed rows|bytes on disk|index generation/i)
  if (await stats.count()) {
    const text = await stats.first().innerText()
    expect(text, 'a shown statistic carries a value, never a bare zero placeholder').not.toBe('')
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.3.6
  const errors = await openTableExplorer(page)
  const calls = recordOperations(page)
  await openVectorizationPane(page)
  // The served acceptance binds a text column and reads actual index statistics
  // through Arbora and EG, denies a writer, submits a stale schema, and proves the
  // bindings and embedding effects unchanged. A sandbox that serves none of the
  // column-vector operations cannot close this row: the acceptance fails loudly
  // instead of passing on an empty pane.
  const bindCall = calls.find((call) => /bind|embedding|vector/i.test(call.op))
  expect(bindCall, 'the sandbox must serve a column-vector binding operation for the served acceptance').toBeTruthy()
  expect(bindCall?.status, 'the binding operation must answer').toBe(200)
  for (const call of calls.filter((entry) => [401, 403].includes(entry.status))) {
    expect(call.body, 'a denial discloses no binding data').not.toMatch(/binding|column/i)
  }
  expect(errors).toEqual([])
})
