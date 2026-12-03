// spec: OVERSTORY-APPS-R050
import { expect, test } from '@playwright/test'
import { recordOperations, signInToSandbox } from './fixtures/loopback-arbora/session'

/**
 * Composed acceptance of the installed host and the real arbora in explicit no-auth mode. It records the
 * operations the browser reached and refuses any fixture answer. The OIDC and built-in modes need their
 * own installed hosts (`e2e/installed-auth.mjs`), and each run names its mode in the report.
 */
test.beforeEach(async ({ page }) => {
  await signInToSandbox(page)
})

test('test_composed_acceptance', async ({ page }, info) => {
  const calls = recordOperations(page)
  await page.goto('/workspace/operate')
  await expect(page.getByRole('main')).toBeVisible()
  await expect.poll(() => calls.length).toBeGreaterThan(0)
  // Every call went to the real arbora, which answers with its own registry digest.
  for (const call of calls) {
    const meta = (call.body as { meta?: { registry_digest?: string } }).meta
    expect(meta?.registry_digest, `${call.op} must carry the real registry digest`).toBeTruthy()
  }
  // An unavailable provider is labelled, never shown as an empty success.
  const unavailable = calls.filter((call) => call.status === 503)
  for (const call of unavailable) expect(call.body).toMatchObject({ ok: false })
  await info.attach('composed-report.json', {
    contentType: 'application/json',
    body: JSON.stringify(
      {
        authMode: 'none',
        browser: info.project.use.browserName ?? 'chromium',
        operations: calls.map((call) => ({ op: call.op, status: call.status })),
      },
      null,
      2,
    ),
  })
})
