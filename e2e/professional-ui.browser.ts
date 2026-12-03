// spec: OVERSTORY-DESIGN-R003.3
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { responses } from './fixtures/documentation-screenshots.mjs'

const ORIGIN = 'http://127.0.0.1:5298'
const records = Array.from({ length: 12 }, (_, index) => ({
  id: `evidence:${index}`,
  type: index % 2 ? 'Note' : 'Document',
  title: `Record ${index + 1}`,
}))

const SCREENS = [
  { name: 'Work', path: '/workspace/work' },
  { name: 'Explore', path: '/workspace/explore?q=project&entity=doc%3Aresearch' },
  { name: 'Operate', path: '/workspace/operate?server=catalog&item=search' },
  { name: 'Chat', path: '/chat' },
  { name: 'Knowledge', path: '/knowledge' },
  { name: 'Graph', path: '/graph' },
  { name: 'Dashboards', path: '/dashboards' },
  { name: 'Table explorer', path: '/table-explorer' },
  { name: 'Workflows', path: '/workflows' },
  { name: 'Usage', path: '/usage' },
  { name: 'System status', path: '/system-status' },
  { name: 'Administration', path: '/admin' },
  { name: 'Configuration', path: '/configuration' },
  { name: 'Memories', path: '/memories' },
  { name: 'Decisions', path: '/decisions' },
]
const VARIANTS = [
  { name: 'wide light', width: 1440, height: 900, scheme: 'light' as const },
  { name: 'wide dark', width: 1440, height: 900, scheme: 'dark' as const },
  { name: 'phone light', width: 390, height: 844, scheme: 'light' as const },
  { name: 'phone dark', width: 390, height: 844, scheme: 'dark' as const },
]

async function prepare(page: Page, scheme: 'light' | 'dark') {
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== ORIGIN) return route.abort('blockedbyclient')
    if (url.pathname === '/api/enhanced/ontology/object-set/search')
      return route.fulfill({ json: { count: records.length, rows: records } })
    const json = (responses as Record<string, unknown>)[url.pathname]
    if (json !== undefined) return route.fulfill({ json })
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/'))
      return route.fulfill({ status: 501, json: { detail: 'Not available in this synthetic fixture' } })
    return route.continue()
  })
  await page.routeWebSocket('**/*', (socket) => {
    socket.close()
  })
  await page.emulateMedia({ colorScheme: scheme })
  await page.addInitScript((value) => {
    localStorage.setItem('pydantic-chat-ui-theme', value)
    localStorage.setItem('overstory.consent-dismissed', 'overstory-consent-v1')
  }, scheme)
}

for (const variant of VARIANTS) {
  test(`no_serious_accessibility_violations_per_screen ${variant.name}`, async ({ page }) => {
    await page.setViewportSize({ width: variant.width, height: variant.height })
    await prepare(page, variant.scheme)
    const found: string[] = []
    for (const screen of SCREENS) {
      await page.goto(screen.path)
      await page.waitForLoadState('networkidle')
      // Every screen renders a heading once its data settles (or its unavailable state shows).
      await expect(page.getByRole('heading').first()).toBeVisible()
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      for (const violation of result.violations)
        if (violation.impact === 'serious' || violation.impact === 'critical')
          found.push(
            `${screen.name}: ${violation.id} (${violation.impact}) at ${violation.nodes
              .slice(0, 3)
              .map((node) => node.target.join(' ') + ' ' + node.html.slice(0, 160))
              .join(', ')}`,
          )
    }
    expect(found).toEqual([])
  })
}
