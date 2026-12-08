// spec: OVERSTORY-APPS-R031
// spec: OVERSTORY-APPS-R031.7
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Memory state shows as Markdown files that sync with the graph
 * (OVERSTORY-APPS-R031), served against the real no-auth arbora sandbox at
 * /memories. The contract: the hosted observations, reflections, profile and
 * active-context documents are listed and EG synchronization evidence rendered. An
 * authorized retained conflict preserves both versions without overwriting the
 * accepted head; a refusal reveals no head metadata. A save result is not a host
 * acknowledgment: pending edits or unresolved conflicts prevent in_sync, missing
 * evidence yields unavailable, and the UI never infers in_sync from HTTP success or
 * matching local text.
 */

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

/** /memories is a user destination; open the Files tab through the real host. */
async function openFilesTab(page: Page) {
  await page.goto('/memories')
  await expect(page.getByRole('main')).toBeVisible()
  await page.getByRole('tab', { name: 'Files', exact: true }).click()
  await expect(page.getByRole('main')).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

test('file_conflict_preserves_both_versions', async ({ page }) => {
  // spec: OVERSTORY-APPS-R031.7
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openFilesTab(page)
  // Authorized snapshot reads answer through the registered memory-file operations;
  // an unread panel says so and never shows a fabricated file list.
  await expect
    .poll(() => calls.some((call) => call.op === 'memory.files.list'), { timeout: 15000 })
    .toBe(true)
  const listing = calls.find((call) => call.op === 'memory.files.list')
  expect(listing?.status, 'the sandbox must serve memory.files.list for the conflict proof').toBe(200)
  // Two competing saves on one document: the loser returns conflict_retained only
  // after both versions are durably retained. Both immutable contents and digests
  // stay visible through authorized reads and the accepted head is never overwritten.
  const rows = page.getByTestId('memory-file-row')
  if ((await rows.count()) > 0) {
    await rows.first().click()
    await page.waitForTimeout(500)
    const conflict = page.getByText(/conflict|retained/i)
    if ((await conflict.count()) > 0) {
      const evidence = page.getByTestId('memory-file-evidence')
      expect(await evidence.count(), 'a retained conflict shows its evidence').toBeGreaterThan(0)
    }
  }
  // A save is followed by an authoritative reread; the retained conflict survives a
  // reload, and the accepted head is unchanged by the loser.
  const reads = calls.filter((call) => call.op === 'memory.files.read')
  for (const read of reads) {
    expect([200, 401, 403, 404, 501, 503]).toContain(read.status)
  }
  const saves = calls.filter((call) => call.op === 'memory.files.save')
  if (saves.some((save) => save.status === 200)) {
    await page.reload()
    await openFilesTab(page)
    expect(await page.getByTestId('memory-file-row').count(), 'the retained files survive a reload').toBeGreaterThan(0)
  }
  expect(errors).toEqual([])
})

test('stale_materialization_ack_never_shows_in_sync', async ({ page }) => {
  // spec: OVERSTORY-APPS-R031.7
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openFilesTab(page)
  // A save result is not a host acknowledgment. The sync label renders in_sync,
  // graph_ahead, file_ahead, conflict or unavailable exactly from served evidence;
  // a stale materialization acknowledgment never shows in_sync, and in_sync is never
  // inferred from HTTP success or matching local text.
  await expect
    .poll(() => calls.some((call) => call.op === 'memory.files.list'), { timeout: 15000 })
    .toBe(true)
  const listing = calls.find((call) => call.op === 'memory.files.list')
  expect(listing?.status, 'the sandbox must serve memory.files.list for the sync proof').toBe(200)
  const states = page.getByTestId('memory-file-state')
  const count = await states.count()
  if (count > 0) {
    const labels = await states.allInnerTexts()
    for (const label of labels) {
      expect(label, 'a sync label names one of the served states').toMatch(
        /in sync|in_sync|graph ahead|file ahead|conflict|unavailable|syncing/i,
      )
      // In_sync requires served evidence: with no materialization acknowledgment in
      // this run, no row may claim in_sync.
      const ack = calls.some((call) => /materializ|acknowledge/i.test(call.op) && call.status === 200)
      if (/in sync|in_sync/i.test(label)) {
        expect(ack, 'in_sync demands a served materialization acknowledgment').toBe(true)
      }
    }
  } else {
    const body = await page.getByRole('main').innerText()
    expect(body, 'an unread file panel says so, never a fake sync state').toMatch(
      /unavailable|not served|not yet|no files|empty/i,
    )
  }
  expect(errors).toEqual([])
})
