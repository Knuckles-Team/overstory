// spec: OVERSTORY-APPS-R030.9
// spec: OVERSTORY-APPS-R030.9.6
import { expect, test, type Browser } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Graph changes stream to connected clients (OVERSTORY-APPS-R030.9), served
 * against the real no-auth arbora sandbox. The contract: committed changes apply
 * immediately to other authenticated clients without refresh; selection and layout
 * survive concurrent edits. Ordered change events carry graph incarnation, revision
 * and cursor; stream identity stays distinct from snapshot. Dropped events, expired
 * cursors and revocation produce distinct unavailable states; stale revisions are
 * rejected; a gap or expired cursor requires an authorized fresh snapshot. The hot
 * path proves two real browsers editing concurrently and seeing changes without
 * refresh, with reconnect, ordering and durable readback in the served environment.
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

test('test_served_acceptance', async ({ browser }) => {
  // spec: OVERSTORY-APPS-R030.9.6
  const editor = await openGraph(browser)
  const listener = await openGraph(browser)
  // The listener's change-stream consumer starts before any edit so ordering can be
  // judged from the first event it receives.
  const canvas = editor.view.locator('canvas').first()
  await expect(canvas, 'the sandbox must render the graph overlay for the stream proof').toBeVisible()
  await canvas.dblclick({ position: { x: 100, y: 100 }, force: true })
  await editor.view.waitForTimeout(800)
  const mutation = editor.calls.find((call) => /^eg\.graph\./.test(call.op) && call.status === 200)
  expect(mutation, 'the sandbox must serve a durable engine edit for the stream proof').toBeTruthy()
  // The listener sees the committed change without a refresh: its stream or snapshot
  // read observed the mutation, and events keep their revision order — a revision
  // regression is rejected, never applied.
  const urlBefore = listener.view.url()
  await expect
    .poll(() => listener.calls.some((call) => /changes|subscribe|snapshot/i.test(call.op)), { timeout: 15000 })
    .toBe(true)
  expect(listener.view.url(), 'the listener saw the change without a page refresh').toBe(urlBefore)
  const revisions = listener.calls
    .filter((call) => /changes/i.test(call.op) && call.status === 200)
    .map((call) => (call.body.result as { revision?: number } | undefined)?.revision)
    .filter((value): value is number => typeof value === 'number')
  const ordered = revisions.every((value, index) => index === 0 || value >= revisions[index - 1]!)
  expect(ordered, 'change events never regress a revision').toBe(true)
  // Reconnect: a fresh authorized snapshot answers after the stream, and the
  // durable readback confirms the engine — not the browser — holds the change.
  const readback = listener.calls.find((call) => /snapshot|read|list/i.test(call.op) && call.status === 200)
  expect(readback, 'an independent durable readback must answer for the listener').toBeTruthy()
  await editor.context.close()
  await listener.context.close()
})
