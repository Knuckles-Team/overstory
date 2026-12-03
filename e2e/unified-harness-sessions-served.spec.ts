// spec: OVERSTORY-APPS-R006.4.6
import { expect, test } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Served acceptance against the real arbora no-auth sandbox. The manifest comes from the owner, and the
 * sessions come from its index. Nothing here answers an operation. A manifest with no harness is a
 * failure of the sandbox data, not a pass.
 */
interface Session {
  harness_id: string
  source_session_id: string
}

interface Manifest {
  harnesses: { harness_id: string }[]
}

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

test('test_served_acceptance', async ({ page }) => {
  const calls = recordOperations(page)
  await page.goto('/sessions')
  await expect(page.getByLabel('Declared harnesses')).toBeVisible()
  await expect.poll(() => calls.some((call) => call.op === 'harnesses.manifest' && call.status === 200)).toBe(true)
  const manifestCall = calls.find((call) => call.op === 'harnesses.manifest')
  const manifest = (manifestCall?.body.result as { value?: Manifest } | undefined)?.value
  const declared = manifest?.harnesses.map((harness) => harness.harness_id) ?? []
  expect(declared.length, 'the sandbox must declare at least one harness').toBeGreaterThan(0)
  // Each declared harness appears once in the list, whatever the count.
  const listed = await page.getByLabel('Declared harnesses').getByRole('listitem').allInnerTexts()
  expect(listed).toHaveLength(declared.length)
  for (const harness of declared) {
    await page.getByPlaceholder('Search sessions by harness or session id').fill(harness)
    await page.getByRole('button', { name: 'Search', exact: true }).click()
    await expect.poll(() => calls.some((call) => call.op === 'sessions.search' && call.status === 200)).toBe(true)
  }
  // No page repeats a session identity.
  for (const call of calls.filter((entry) => entry.op === 'sessions.search' || entry.op === 'sessions.browse')) {
    const value = (call.body.result as { value?: { sessions?: Session[] } } | undefined)?.value
    const ids = (value?.sessions ?? []).map((session) => `${session.harness_id}/${session.source_session_id}`)
    expect(new Set(ids).size, `${call.op} repeats an identity`).toBe(ids.length)
  }
})
