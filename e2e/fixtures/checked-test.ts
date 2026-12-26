import { readFileSync } from 'node:fs'
import { expect, test as base } from '@playwright/test'
import { departureCheck } from '../../src/__tests__/arbora-answers/conformance'

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const departsFromArbora = departureCheck({
  openapi: read('../../src/lib/arbora-api/generated/openapi.json'),
  recorded: read('../../src/__tests__/arbora-answers/recorded.json'),
})

/** A journey whose stand-ins for arbora answers are ones arbora gives (OVERSTORY-APPS-R050.1). */
export const test = base.extend<{ arboraStandIns: void }>({
  arboraStandIns: [
    async ({ page }, use) => {
      const departures: Promise<string>[] = []
      page.on('response', (response) => {
        const { pathname } = new URL(response.url())
        if (!pathname.startsWith('/api/v1/ops/')) return
        const checked = response.json().then(
          (body: unknown) => departsFromArbora(pathname, body),
          () => '', // the page went away before the body was read
        )
        departures.push(checked)
      })
      await use()
      const found = new Set((await Promise.all(departures)).filter(Boolean))
      expect([...found], 'stand-ins that arbora would not answer').toEqual([])
    },
    { auto: true },
  ],
})
export { expect }
