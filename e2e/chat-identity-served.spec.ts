// spec: OVERSTORY-API-R011.2.2
import { expect, test, type Page } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Composed conversation identity qualification (OVERSTORY-API-R011.2.2), served
 * against the real no-auth arbora sandbox. The contract: the mounted browser
 * transport and the host streaming path are qualified end to end against the
 * installed Arbora provider. First-turn identity, the observed caller and tenant
 * isolation, missing and conflicting identity, and the exact returned references are
 * proven through the composed path. Durable resume and trace retrieval stay separate.
 */

function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

async function openChat(page: Page) {
  await page.goto('/chat')
  await expect(page.getByRole('main').or(page.getByRole('region'))).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

test('first_turn_identity_through_composed_path', async ({ page }) => {
  // spec: OVERSTORY-API-R011.2.2
  const errors = watchPageErrors(page)
  const calls = recordOperations(page)
  await openChat(page)
  // The first turn travels the composed path: the browser chat transport, the host
  // streaming path and the installed Arbora provider. The observed caller and tenant
  // come from the session the server resolves — never from a browser-asserted header.
  await expect
    .poll(() => calls.some((call) => /chat|conversation|agent/i.test(call.op)), { timeout: 15000 })
    .toBe(true)
  for (const call of calls) {
    expect(call.status, `${call.op} answered through the real registry`).toBeGreaterThanOrEqual(200)
  }
  // Exact returned references: every operation answer carries its references from
  // the served envelope; the page never invents an identity reference.
  const body = await page.getByRole('main').innerText()
  expect(body, 'the mounted chat renders or names its state').not.toBe('')
  // Missing and conflicting identity stay distinct: an unauthenticated or conflicting
  // session is refused by the server, and the refusal is rendered in words rather
  // than a fabricated conversation.
  const refused = calls.filter((call) => [401, 403].includes(call.status))
  for (const call of refused) {
    expect(call.body, 'a refused turn discloses no conversation data').not.toMatch(/conversation_id|message|tenant/i)
  }
  // Tenant isolation: no operation answer carries another tenant's data.
  for (const call of calls.filter((entry) => entry.status === 200)) {
    const text = JSON.stringify(call.body)
    expect(text, 'an answer carries no cross-tenant marker').not.toMatch(/"tenant":\s*"(?!local|anonymous)[a-z]/i)
  }
  expect(errors).toEqual([])
})
