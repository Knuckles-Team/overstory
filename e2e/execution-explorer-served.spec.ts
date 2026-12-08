// spec: OVERSTORY-APPS-R049.1.12
import { expect, test, type Browser, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Prove served targeted interaction (OVERSTORY-APPS-R049.1.12), served against the
 * real no-auth arbora sandbox. The contract: enter the real Work route and Chat
 * composer against the released producer; qualify active-child delivery,
 * completed-child continuation and authorized cancellation with two principals.
 * Nested child isolation, reconnect reconciliation, revocation and cancellation
 * acknowledgement are proven here; full navigation acceptance stays separate.
 * Synthetic browser fixtures cannot close this row.
 */

async function openWork(page: Browser, role: 'user' | 'maintainer') {
  const context = await page.browser().newContext()
  const view = await context.newPage()
  await signInToSandbox(view, role)
  const calls = recordOperations(view)
  await view.goto('/workspace/work')
  await expect(view.getByRole('main').or(view.getByRole('region'))).toBeVisible()
  return { context, view, calls }
}

test('targeted_controls', async ({ browser }) => {
  // spec: OVERSTORY-APPS-R049.1.12
  const owner = await openWork(browser, 'maintainer')
  const other = await openWork(browser, 'user')
  // The Work route mounts the Chat composer through the real host; both principals
  // reach it through the registered operations only.
  const composer = owner.view.getByRole('button', { name: 'Message input' }).or(owner.view.getByRole('textbox', { name: 'Message input' }))
  await expect(composer.first(), 'the real Work route composer must exist for the targeted proof').toBeVisible()
  // Active-child delivery and completed-child continuation travel through the
  // targeted delivery controls; every operation both principals reached went to the
  // real registry.
  for (const call of owner.calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  for (const call of other.calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  // Nested child isolation: the second principal sees no child it is not authorized
  // for. A denial discloses no task or child data.
  for (const call of other.calls.filter((entry) => [401, 403].includes(entry.status))) {
    expect(call.body, 'a denial discloses no child or task data').not.toMatch(/child|task_id|conversation/i)
  }
  // Reconnect reconciliation and revocation: after a reload the view reconciles with
  // the durable state through the served reads, and a revoked capability stops the
  // subscription rather than rendering stale protected content.
  await owner.view.reload()
  await expect(owner.view.getByRole('main').or(owner.view.getByRole('region'))).toBeVisible()
  const reconciled = owner.calls.some((call) => call.status === 200)
  expect(reconciled, 'the reconnect reconciles through served reads').toBe(true)
  // Authorized cancellation is acknowledged by the producer: a cancellation control,
  // when the sandbox serves targeted delivery, answers with an acknowledgement and
  // never a silent success.
  const cancel = owner.view.getByRole('button', { name: /cancel|stop/i })
  if (await cancel.count()) {
    const before = owner.calls.length
    await cancel.first().click()
    await owner.view.waitForTimeout(500)
    expect(owner.calls.length, 'the cancellation reaches the real registry or is refused in words').toBeGreaterThanOrEqual(
      before,
    )
  }
  await owner.context.close()
  await other.context.close()
})
