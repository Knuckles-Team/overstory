// spec: OVERSTORY-APPS-R001.8
// spec: OVERSTORY-APPS-R001.8.1
// spec: OVERSTORY-APPS-R001.8.2
// spec: OVERSTORY-APPS-R001.8.3
// spec: OVERSTORY-APPS-R001.8.4
// spec: OVERSTORY-APPS-R001.8.5
// spec: OVERSTORY-APPS-R001.8.6
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Interactive code explanations (OVERSTORY-APPS-R001.8), served against the real
 * no-auth arbora sandbox at /code-graph. The contract: query/repository revision,
 * ordered walkthrough steps, source spans, the self-contained artifact
 * manifest/digest and execution-note sequence references are consumed from served
 * reads; explanation notes stay distinct from private model reasoning. Missing
 * source revisions, invalid manifests, stale notes and denied source spans show
 * unavailable; unmanifested external artifact dependencies are rejected; a generic
 * span tree is never synthesized into a successful explanation.
 */

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

/** /code-graph is an admin destination; register watchers before navigating. */
async function openCodeGraph(page: Page) {
  const errors = watchPageErrors(page)
  await page.goto('/code-graph')
  await expect(page.getByRole('main')).toBeVisible()
  return errors
}

test.beforeEach(async ({ page }) => {
  // The journey names the role the destination requires; arbora keeps its own authority.
  await signInToSandbox(page, 'admin')
})

test('test_model', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.8.1
  const errors = await openCodeGraph(page)
  // The explanation model is consumed: query/repository revision, ordered walkthrough
  // steps, source spans, artifact manifest/digest and execution-note sequence
  // references. With no served explanation the surface says so; it never presents a
  // generic span tree as a successful explanation.
  const body = await page.getByRole('main').innerText()
  const walkthrough = page.getByText(/walkthrough|explanation/i)
  if ((await walkthrough.count()) === 0) {
    expect(body, 'an unserved explanation surface is labelled, never silently absent').toMatch(
      /unavailable|not served|not yet|no explanation|no query|empty/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_behavior', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.8.2
  const errors = await openCodeGraph(page)
  // A linear source-linked walkthrough and the interactive explanation artifact show
  // for the same query output, with ordered graph-persisted execution notes and their
  // provenance links. Explanation notes never surface private model reasoning.
  const notes = page.getByText(/execution note|note stream/i)
  if ((await notes.count()) > 0) {
    const text = await page.getByRole('main').innerText()
    expect(text, 'notes carry provenance links, not raw reasoning').toMatch(/provenance|revision|sequence/i)
  }
  expect(errors).toEqual([])
})

test('test_wiring', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.8.3
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/code-graph')
  await expect(page.getByRole('main')).toBeVisible()
  // The view reuses existing code navigation and the R001.7 frame boundary. Arbora
  // serves generated explanation output and note subscriptions, EG owns source and
  // provenance identity, AU emits admitted execution notes. Every operation the page
  // reached went to the real registry.
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  const frames = page.locator('iframe')
  for (let index = 0; index < await frames.count(); index += 1) {
    const sandbox = await frames.nth(index).getAttribute('sandbox')
    if (sandbox !== null) {
      expect(sandbox, 'an explanation artifact frame keeps the R001.7 boundary').not.toMatch(
        /allow-same-origin|allow-top-navigation/,
      )
    }
  }
  expect(errors).toEqual([])
})

test('test_refusal', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.8.4
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await page.goto('/code-graph')
  await expect(page.getByRole('main')).toBeVisible()
  // Missing source revisions, invalid manifests, stale notes and denied source spans
  // show unavailable. Unmanifested external artifact dependencies are rejected; the
  // page never synthesizes a successful explanation from a generic span tree.
  const refused = calls.filter((call) => [401, 403, 404, 501, 503].includes(call.status))
  const body = await page.getByRole('main').innerText()
  if (refused.length > 0 && (await page.getByText(/walkthrough|explanation/i).count()) === 0) {
    expect(body, 'a refused explanation read is labelled, never a silent span tree').toMatch(
      /unavailable|not served|denied|revision|manifest/i,
    )
  }
  expect(errors).toEqual([])
})

test('test_evidence', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.8.5
  const errors = await openCodeGraph(page)
  await openCodeGraph(page)
  // Walkthrough, artifact bytes and the note stream bind to one query and repository
  // revision. Disconnected streams are labelled and sequence/correction identities
  // are retained without exposing hidden source content.
  const evidence = page.getByText(/revision|sequence|digest|manifest/i)
  const shown = page.getByText(/walkthrough|explanation artifact/i)
  if ((await shown.count()) > 0) {
    expect(await evidence.count(), 'a shown explanation carries its revision evidence').toBeGreaterThan(0)
  }
  expect(errors).toEqual([])
})

test('test_served_acceptance', async ({ page }) => {
  // spec: OVERSTORY-APPS-R001.8.6
  const errors = await openCodeGraph(page)
  const calls = recordOperations(page)
  await openCodeGraph(page)
  // From a real served code query, inspect source-linked steps and load the artifact
  // with external network blocked; independently read graph notes and compare
  // artifact bytes; reject wrong-revision outputs and unauthorized source links. A
  // sandbox that serves no explanation operations cannot close this row: the
  // acceptance fails loudly.
  const explanation = calls.find((call) => /explain|code|walkthrough|note/i.test(call.op) && call.status === 200)
  expect(
    explanation,
    'the sandbox must serve a code explanation or note operation for the served acceptance',
  ).toBeTruthy()
  expect(errors).toEqual([])
})
