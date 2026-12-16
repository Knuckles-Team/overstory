import type { Page } from '@playwright/test'

/**
 * Synthetic identity and API for browser journeys that run with no live stack
 * (the no-auth sandbox). Every unmodelled API path answers 501 so a view that
 * needs real data shows its own unavailable state instead of hanging.
 */
export async function useSyntheticWorkspace(page: Page, options: { theme?: string } = {}) {
  // The embedded IDE origin is not reachable offline; answer with an inert page so the frame
  // does not become a browser error document.
  await page.route('http://code.example/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>IDE</title><p>IDE stub</p>' }),
  )
  await page.route('**/auth/session', (route) =>
    route.fulfill({
      json: {
        authenticated: true,
        subject: 'workspace-reader',
        tenant: 'synthetic',
        webui_role: 'admin',
        roles: ['kg:read', 'kg:admin'],
        csrf_token: 'synthetic-csrf',
      },
    }),
  )
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    const result = (value: unknown) =>
      route.fulfill({
        json: { ok: true, result: { value }, meta: { registry_digest: 'synthetic', api_version: '1' } },
      })
    if (path === '/api/v1/ops/fleet.status') return result({ children: { catalog: { state: 'up' } } })
    if (path === '/api/v1/ops/fleet.catalog.list') return result({ items: [], next_cursor: null })
    // The embedding gallery reads its items through the served memory.list operation
    // (OVERSTORY-APPS-R055.1); the matrix opens the route at every viewport, so the
    // fixture answers with placed entries and one unplaced entry.
    if (path === '/api/v1/ops/memory.list')
      return result({
        entries: [
          {
            key: 'entry-alpha',
            value: { kind: 'memory', title: 'Alpha memory', text: 'A placed gallery item.', embedding: [0.12, -0.4, 0.77] },
          },
          {
            key: 'entry-beta',
            value: { kind: 'document', title: 'Beta document', text: 'Another placed gallery item.', embedding: [-0.31, 0.55, 0.02] },
          },
          {
            key: 'entry-gamma',
            value: { kind: 'media', title: 'Gamma media', text: 'A third placed gallery item.', embedding: [0.66, 0.08, -0.19] },
          },
          { key: 'entry-delta', value: { kind: 'memory', title: 'Delta memory', text: 'An item without an embedding.' } },
        ],
      })
    if (path.startsWith('/api/configure'))
      return route.fulfill({
        json: {
          models: [
            { id: 'synthetic-a', name: 'Synthetic A' },
            { id: 'synthetic-b', name: 'Synthetic B' },
          ],
          builtinTools: [],
        },
      })
    if (path === '/api/enhanced/models') return route.fulfill({ json: { models: [], default_id: '' } })
    if (path === '/api/chats') return route.fulfill({ json: [] })
    if (path.startsWith('/api/chats/')) return route.fulfill({ json: { messages: [] } })
    return route.fulfill({ status: 501, json: { detail: 'Unavailable in the synthetic workspace fixture' } })
  })
  await page.addInitScript(() => localStorage.setItem('overstory.consent-dismissed', 'overstory-consent-v1'))
  if (options.theme) {
    await page.addInitScript((value) => localStorage.setItem('pydantic-chat-ui-theme', value), options.theme)
  }
}
