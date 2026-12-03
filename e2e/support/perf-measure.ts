// spec: OVERSTORY-DESIGN-R010.1
import type { Page } from '@playwright/test'

export interface LoadMetrics {
  lcp: number
  lcpElement: string
  cls: number
  shifts: string[]
}

/** Observers are installed before any script runs, and buffered entries are replayed. */
export async function observeLoad(page: Page) {
  await page.addInitScript(() => {
    const store = { lcp: 0, lcpElement: '', cls: 0, shifts: [] as string[] }
    ;(window as unknown as { __perf: typeof store }).__perf = store
    const describe = (node: Node | null | undefined) => {
      const el = node instanceof Element ? node : node?.parentElement
      if (!el) return '?'
      const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''
      return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${cls ? '.' + cls : ''}`
    }
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as PerformanceEntry[] & { element?: Element }[]) {
        store.lcp = entry.startTime
        store.lcpElement = describe((entry as unknown as { element?: Element }).element)
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as unknown as {
          value: number
          hadRecentInput: boolean
          sources?: { node?: Node; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[]
        }
        if (shift.hadRecentInput) continue
        store.cls += shift.value
        store.shifts.push(
          `${shift.value.toFixed(3)} ${(shift.sources ?? [])
            .map((source) => {
              const a = source.previousRect
              const b = source.currentRect
              return `${describe(source.node)} x ${Math.round(a.x)}->${Math.round(b.x)} w ${Math.round(a.width)}->${Math.round(b.width)} y ${Math.round(a.y)}->${Math.round(b.y)} h ${Math.round(a.height)}->${Math.round(b.height)}`
            })
            .join(' + ')}`,
        )
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
}

export async function readLoad(page: Page): Promise<LoadMetrics> {
  return page.evaluate(() => (window as unknown as { __perf: LoadMetrics }).__perf)
}

/** Frame intervals from requestAnimationFrame over a quiet window, in milliseconds. */
export async function idleFrameP95(page: Page, windowMs = 2000): Promise<number> {
  return page.evaluate(
    (duration) =>
      new Promise<number>((resolve) => {
        const deltas: number[] = []
        let last = 0
        const start = performance.now()
        const tick = (now: number) => {
          if (last) deltas.push(now - last)
          last = now
          if (now - start < duration) requestAnimationFrame(tick)
          else {
            deltas.sort((a, b) => a - b)
            resolve(deltas[Math.min(deltas.length - 1, Math.ceil(deltas.length * 0.95) - 1)] ?? 0)
          }
        }
        requestAnimationFrame(tick)
      }),
    windowMs,
  )
}
