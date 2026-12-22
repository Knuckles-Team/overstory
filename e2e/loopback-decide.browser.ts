import { expect, test } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Live journeys against the real arbora no-auth sandbox (see
 * `fixtures/loopback-arbora`). They assert what arbora main and its engine
 * actually serve to a store that holds no project yet. The component tests
 * prove the labelled unavailable state. The decide and follow-a-goal outcomes
 * of DECIDE-R009.3 and R010.2 need stored proposals and goals, so those rows
 * stay open.
 */

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

// spec: OVERSTORY-DECIDE-R009.1
test('the proposal list of a repository without proposals is read and shown as empty', async ({ page }) => {
  const calls = recordOperations(page)
  await page.goto('/proposals')
  await page.getByLabel('Repository').fill('org/repo')
  await page.getByRole('button', { name: 'Load' }).click()
  await expect(page.getByText('No proposals for this repository.')).toBeVisible()
  await expect(page.getByText('is not served yet', { exact: false })).toHaveCount(0)
  await expect.poll(() => calls.find((call) => call.op === 'development.proposal.list')?.status).toBe(200)
})

// spec: OVERSTORY-DECIDE-R010.1
test('an artifact question without a match is answered and shown as an empty answer', async ({ page }) => {
  const calls = recordOperations(page)
  await page.goto('/artifact-graph')
  await page.getByLabel('Question').selectOption('unbound_requirements')
  await page.getByRole('button', { name: 'Ask' }).click()
  await expect(page.getByText('Arbora answered and found nothing.', { exact: false })).toBeVisible()
  await expect.poll(() => calls.find((call) => call.op === 'spec.query')?.status).toBe(200)
})

// spec: OVERSTORY-DECIDE-R011
test('the mode of a repository is read from the engine, and an anonymous change is refused', async ({ page }) => {
  const calls = recordOperations(page)
  await page.goto('/project-mode')
  await page.getByLabel('Repository').fill('org/repo')
  await page.getByRole('button', { name: 'Load' }).click()
  // A repository without a record has the mode `reference`.
  await expect(page.getByText('Mode of org/repo: reference')).toBeVisible()
  await expect.poll(() => calls.find((call) => call.op === 'project.mode.get')?.status).toBe(200)
  // The change goes straight to arbora: an anonymous principal is refused, never self-approved.
  const change = await page.request.post('/api/v1/ops/project.mode.set', {
    data: { repository: 'org/repo', mode: 'development', reason: null },
  })
  expect(change.status()).toBe(403)
  expect(await change.json()).toMatchObject({ error: { code: 'PRINCIPAL_NOT_ALLOWED' } })
})
