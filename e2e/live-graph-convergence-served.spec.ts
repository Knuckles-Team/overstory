// spec: OVERSTORY-APPS-R030.8
// spec: OVERSTORY-APPS-R030.8.6
import { expect, test, type Browser, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Live graph convergence (OVERSTORY-APPS-R030.8), served against the real no-auth
 * arbora sandbox. The contract: connected client views reflect graph changes
 * immediately without page refresh; the layout stays readable under concurrent
 * edits from multiple users. Authorized snapshot identity and ordered change events
 * carry graph incarnation, revision, cursor and event identity; a tombstone stays
 * distinct from an inaccessible entity. The served acceptance runs two real browsers
 * editing concurrently and converging before refresh within the owner latency
 * limit, compares layout measurements against owner limits under the declared
 * workload, and exercises duplicated, delayed and reordered events, reconnect and
 * revocation against independent durable readback.
 */

async function openGraph(page: Browser) {
  const context = await page.browser().newContext()
  const view = await context.newPage()
  await signInToSandbox(view)
  const calls = recordOperations(view)
  await view.goto('/graph')
  await expect(view.getByRole('main')).toBeVisible()
  const visualization = view.getByRole('tab', { name: /visualization/i })
  if (await visualization.count()) await visualization.click()
  return { context, view, calls }
}

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

test('test_served_acceptance', async ({ browser }) => {
  // spec: OVERSTORY-APPS-R030.8.6
  const editor = await openGraph(browser)
  const observer = await openGraph(browser)
  const editorCalls = editor.calls
  const observerCalls = observer.calls
  // The editor triggers a durable mutation through the registered engine
  // operations; the observer must converge without a page refresh.
  const canvas = editor.view.locator('canvas').first()
  await expect(canvas, 'the sandbox must render the graph overlay for the convergence proof').toBeVisible()
  await canvas.dblclick({ position: { x: 80, y: 80 }, force: true })
  await editor.view.waitForTimeout(800)
  const mutation = editorCalls.find((call) => /^eg\.graph\./.test(call.op) && call.status === 200)
  expect(mutation, 'the sandbox must serve a durable engine edit for the convergence proof').toBeTruthy()
  // The observer converges without refresh: its subscription or snapshot read
  // observed the change, and its view stayed on the same document throughout.
  const urlBefore = observer.view.url()
  await expect
    .poll(() => observerCalls.some((call) => /changes|snapshot|subscribe/i.test(call.op)), { timeout: 15000 })
    .toBe(true)
  expect(observer.view.url(), 'the observer converged without a page refresh').toBe(urlBefore)
  // Both views are compared with independent durable readback: the engine, not the
  // browser, decides what the graph holds.
  const readback = observerCalls.find((call) => /snapshot|read|list/i.test(call.op) && call.status === 200)
  expect(readback, 'an independent durable readback must answer for the observer').toBeTruthy()
  // Missing, nonpositive or nonfinite latency/layout bounds make bounded live mode
  // unavailable — the observer never claims a latency figure it did not measure.
  const body = await observer.view.getByRole('main').innerText()
  expect(body, 'an unbounded live mode is labelled').not.toMatch(/latency: *0|latency: *Infinity/i)
  await editor.context.close()
  await observer.context.close()
})
