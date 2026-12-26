// spec: OVERSTORY-DESIGN-R003.3
// Also binds OVERSTORY-DESIGN-R002.3 (contrast, glass, control edges), R003.1 (click counts), R005.6 (stillness)
// and R010.1 (budgets). Each test carries its own row in a `// spec:` comment.
import AxeBuilder from '@axe-core/playwright'
import { type Page } from '@playwright/test'
import { expect, test } from './fixtures/checked-test'
import { scanTextContrast } from './support/contrast-scan'
import { idleFrameP95, observeLoad, readLoad } from './support/perf-measure'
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
      // A toast mid-entrance is partly transparent; measure once every entrance has finished.
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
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

// spec: OVERSTORY-DESIGN-R002.3
const WORKSPACE_SCREENS = SCREENS.slice(0, 3)
// The photograph is an option on the workspace destinations; every screen is read over the plain field.
const screensFor = (backdrop: string) => (backdrop === 'plain' ? SCREENS : WORKSPACE_SCREENS)
const BACKDROPS = [
  { name: 'plain', scene: 'plain' },
  { name: 'photo', scene: 'canopy' },
] as const

for (const variant of VARIANTS)
  for (const backdrop of BACKDROPS) {
    test(`composited_contrast_and_glass_per_screen ${variant.name} ${backdrop.name}`, async ({ page }) => {
      await page.setViewportSize({ width: variant.width, height: variant.height })
      await prepare(page, variant.scheme)
      await page.addInitScript((scene) => localStorage.setItem('overstory.wallpaper-scene', scene), backdrop.scene)
      const found: string[] = []
      let floor = Infinity
      for (const screen of screensFor(backdrop.name)) {
        await page.goto(screen.path)
        await page.waitForLoadState('networkidle')
        await expect(page.getByRole('heading').first()).toBeVisible()
        // Measure the settled screen: a lazy chunk still arriving changes the layout between reads.
        await expect(page.getByText('Loading…')).toHaveCount(0)
        await page.waitForTimeout(500)
        const { checked, findings, lowest } = await scanTextContrast(page)
        floor = Math.min(floor, lowest)
        expect(checked, `${screen.name} has measurable text`).toBeGreaterThan(5)
        for (const f of findings)
          found.push(`${screen.name}: "${f.text}" ${f.selector} ${f.ratio}:1 < ${f.required}:1 (${f.fg} on ${f.bg})`)
        // Only chrome (header rail, map) and overlays may blur, and only over a photograph.
        const blurred = await page.evaluate(() =>
          [...document.querySelectorAll('body *')]
            .filter((el) => {
              const style = getComputedStyle(el)
              return style.backdropFilter && style.backdropFilter !== 'none'
            })
            .filter(
              (el) =>
                !el.closest(
                  '.workspace-context-rail, .workspace-map, [role="dialog"], [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper], [data-sonner-toaster]',
                ),
            )
            .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}`),
        )
        if (blurred.length) found.push(`${screen.name}: content container blurs: ${blurred.join(', ')}`)
        if (backdrop.name === 'plain') {
          const plainBlur = await page.evaluate(
            () =>
              [...document.querySelectorAll('.workspace-context-rail, .workspace-map')].filter((el) => {
                const filter = getComputedStyle(el).backdropFilter
                return filter && filter !== 'none'
              }).length,
          )
          if (plainBlur) found.push(`${screen.name}: chrome blurs over the plain backdrop`)
        }
      }
      console.log(`lowest composited contrast ${variant.name} ${backdrop.name}: ${floor} (normalized to 4.5:1 text)`)
      expect(found).toEqual([])
    })
  }

// spec: OVERSTORY-DESIGN-R002.3
// WCAG 1.4.11: the edge a person needs to find a control (its border, or its fill when it has no
// border) reaches 3:1 against what surrounds it. Measured from computed styles on the plain backdrop.
for (const variant of VARIANTS)
  test(`ui_boundaries_reach_3_to_1 ${variant.name}`, async ({ page }) => {
    await page.setViewportSize({ width: variant.width, height: variant.height })
    await prepare(page, variant.scheme)
    const low: string[] = []
    let checked = 0
    for (const screen of SCREENS) {
      await page.goto(screen.path)
      await page.waitForLoadState('networkidle')
      await expect(page.getByRole('heading').first()).toBeVisible()
      await expect(page.getByText('Loading…')).toHaveCount(0)
      const result = await page.evaluate(() => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 1
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!
        const rgba = (value: string) => {
          ctx.clearRect(0, 0, 1, 1)
          ctx.fillStyle = value
          ctx.fillRect(0, 0, 1, 1)
          return Array.from(ctx.getImageData(0, 0, 1, 1).data)
        }
        const over = (top: number[], below: number[]) => {
          const a = top[3] / 255
          return [0, 1, 2].map((i) => top[i] * a + below[i] * (1 - a)).concat([255])
        }
        const surface = (node: Element | null): number[] => {
          if (!node) return [255, 255, 255, 255]
          return over(rgba(getComputedStyle(node).backgroundColor), surface(node.parentElement))
        }
        const lum = (c: number[]) => {
          const [r, g, b] = c.slice(0, 3).map((v) => {
            const x = v / 255
            return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
          })
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const ratio = (a: number[], b: number[]) => {
          const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
          return (hi + 0.05) / (lo + 0.05)
        }
        const out: { name: string; ratio: number; detail: string }[] = []
        const controls = document.querySelectorAll(
          'input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea, [role=combobox], [role=switch], [role=checkbox]',
        )
        for (const el of Array.from(controls)) {
          const box = el.getBoundingClientRect()
          const style = getComputedStyle(el)
          if (box.width < 4 || box.height < 4 || style.visibility === 'hidden' || style.display === 'none') continue
          if (Number(style.opacity) === 0 || el.closest('[hidden], [aria-hidden=true], .sr-only')) continue
          // A bare field inside a bordered or filled group (composer, search row) takes its edge from
          // that group; the group is the control the person sees.
          let host: Element = el
          const drawn = (node: Element) => {
            const st = getComputedStyle(node)
            return parseFloat(st.borderTopWidth) > 0 || rgba(st.backgroundColor)[3] > 0
          }
          for (let depth = 0; depth < 3 && !drawn(host) && host.parentElement; depth++) host = host.parentElement
          const hostStyle = getComputedStyle(host)
          const around = surface(host.parentElement)
          const fill = over(rgba(hostStyle.backgroundColor), around)
          const border = parseFloat(hostStyle.borderTopWidth) > 0 ? over(rgba(hostStyle.borderTopColor), around) : null
          const edge = Math.max(border ? ratio(border, around) : 0, ratio(fill, around))
          out.push({
            name: `${el.tagName.toLowerCase()}${el.getAttribute('aria-label') ? `[${el.getAttribute('aria-label')}]` : ''}`,
            ratio: edge,
            detail: `${el.className.toString().slice(0, 90)} | border ${style.borderTopWidth} ${style.borderTopColor} | bg ${style.backgroundColor} | around ${around.map(Math.round)}`,
          })
        }
        return out
      })
      checked += result.length
      for (const item of result)
        if (item.ratio < 3) low.push(`${screen.name}: ${item.name} boundary ${item.ratio.toFixed(2)}:1 ${item.detail}`)
    }
    console.log(`ui boundaries ${variant.name}: ${checked} controls checked`)
    expect(low).toEqual([])
  })

// spec: OVERSTORY-DESIGN-R005.6
// plain draws nothing; canopy is the still photograph; fluid is a drawn scene that must not repaint.
for (const scene of ['plain', 'canopy', 'fluid'] as const)
  test(`work_areas_stay_still ${scene}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await prepare(page, 'light')
    await page.addInitScript((value) => localStorage.setItem('overstory.wallpaper-scene', value), scene)
    for (const screen of SCREENS.slice(0, 3)) {
      await page.goto(screen.path)
      await page.waitForLoadState('networkidle')
      await expect(page.getByRole('heading').first()).toBeVisible()
      await expect(page.getByText('Loading…')).toHaveCount(0)
      // Data has settled; give any entrance or hover transition time to finish, then sample.
      await page.waitForTimeout(1000)
      const running = await page.evaluate(() =>
        document
          .getAnimations()
          .filter((animation) => animation.playState === 'running')
          .map((animation) => {
            const target = (animation.effect as KeyframeEffect | null)?.target
            const timing = animation.effect?.getComputedTiming()
            return `${animation.constructor.name} ${(animation as CSSAnimation).animationName ?? (animation as CSSTransition).transitionProperty ?? ''} on ${target instanceof Element ? target.tagName.toLowerCase() + '.' + String(target.className).slice(0, 40) : '?'} iterations=${timing?.iterations}`
          }),
      )
      expect(running, `${screen.name} runs no animation once settled`).toEqual([])
      const canvas = page.locator('canvas.workspace-wallpaper')
      if (scene === 'fluid') {
        await expect(canvas, `${screen.name} draws the chosen scene`).toHaveAttribute('data-active', 'true')
        const first = await canvas.screenshot({ animations: 'allow' })
        await page.waitForTimeout(1500)
        const second = await canvas.screenshot({ animations: 'allow' })
        expect(second.equals(first), `${screen.name} wallpaper canvas does not repaint`).toBe(true)
      } else {
        await expect(canvas, `${screen.name} draws no canvas`).toHaveAttribute('data-active', 'false')
        expect(await canvas.evaluate((node: HTMLCanvasElement) => node.width * node.height)).toBe(0)
      }
    }
  })

// spec: OVERSTORY-DESIGN-R003.1
type Counts = { clicks: number; keys: number }
async function startCounting(page: Page) {
  await page.evaluate(() => {
    const counts = { clicks: 0, keys: 0 }
    ;(window as unknown as { __counts: Counts }).__counts = counts
    // A click counts when a pointer made it; a key counts when it is not typed text.
    window.addEventListener(
      'click',
      (event) => {
        if (event.isTrusted && event.detail > 0) counts.clicks++
      },
      true,
    )
    window.addEventListener(
      'keydown',
      (event) => {
        if (!event.isTrusted || ['Control', 'Meta', 'Shift', 'Alt'].includes(event.key)) return
        const target = event.target as HTMLElement | null
        const typing =
          !!target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
        if (event.key.length > 1 || event.ctrlKey || event.metaKey || !typing) counts.keys++
      },
      true,
    )
  })
}
const counted = (page: Page) => page.evaluate(() => (window as unknown as { __counts: Counts }).__counts)
const resetCount = (page: Page) =>
  page.evaluate(() => Object.assign((window as unknown as { __counts: Counts }).__counts, { clicks: 0, keys: 0 }))

test('top_task_click_counts', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await prepare(page, 'light')
  await page.goto('/workspace/work')
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('heading').first()).toBeVisible()
  await startCounting(page)
  const results: string[] = []
  const check = async (task: string, budget: Counts) => {
    const used = await counted(page)
    results.push(`${task}: ${used.clicks} clicks + ${used.keys} keys (budget ${budget.clicks} + ${budget.keys})`)
    expect(used.clicks, `${task} clicks`).toBeLessThanOrEqual(budget.clicks)
    expect(used.keys, `${task} keys`).toBeLessThanOrEqual(budget.keys)
    await resetCount(page)
  }
  const palette = page.getByRole('dialog', { name: 'Find a workspace destination' })
  const field = page.getByRole('textbox', { name: 'Search destinations' })

  // Switch to dark theme.
  await resetCount(page)
  await page.keyboard.press('Control+K')
  await field.pressSequentially('dark')
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await check('switch to dark theme', { clicks: 0, keys: 2 })

  // Switch to comfortable density.
  await page.keyboard.press('Control+K')
  await field.pressSequentially('comfortable')
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('data-density', 'comfortable')
  await check('switch to comfortable density', { clicks: 0, keys: 2 })

  // Open a typed match by keyboard.
  await page.keyboard.press('Control+K')
  await field.pressSequentially('Knowledge')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/workspace\/explore/)
  await check('open a palette match', { clicks: 0, keys: 2 })

  // Reopen a recent destination after leaving it by another route.
  await page
    .getByRole('navigation', { name: 'Primary workspace contexts' })
    .getByRole('link', { name: 'Tools' })
    .click()
  await expect(page).toHaveURL(/\/workspace\/operate/)
  await resetCount(page)
  await page.keyboard.press('Control+K')
  await expect(palette.getByRole('region', { name: 'Recent' })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/workspace\/explore/)
  await check('reopen a recent destination', { clicks: 0, keys: 2 })

  // Show the keyboard shortcuts.
  await page.locator('body').click({ position: { x: 5, y: 5 } })
  await resetCount(page)
  await page.keyboard.press('?')
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible()
  await check('find the keyboard shortcuts', { clicks: 0, keys: 1 })
  await page.keyboard.press('Escape')

  // Return to a saved view.
  await page.goto('/workspace/explore?q=project')
  await page.waitForLoadState('networkidle')
  await startCounting(page)
  await page.getByRole('button', { name: 'Save view' }).click()
  await page.getByLabel('View name').fill('Project evidence')
  await page.getByRole('button', { name: /^Save$/ }).click()
  await expect(page.getByText(/Saved “Project evidence”/)).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Primary workspace contexts' })
    .getByRole('link', { name: 'Tools' })
    .click()
  await expect(page).toHaveURL(/\/workspace\/operate/)
  await resetCount(page)
  await page.keyboard.press('Control+K')
  await field.pressSequentially('Project evidence')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/workspace\/explore\?q=project/)
  await check('return to a saved view', { clicks: 0, keys: 2 })

  // Open a record by name from Chat.
  await page
    .getByRole('navigation', { name: 'Primary workspace contexts' })
    .getByRole('link', { name: 'Chat' })
    .click()
  await expect(page).toHaveURL(/\/workspace\/work/)
  await resetCount(page)
  await page.keyboard.press('Control+K')
  await field.pressSequentially('Record 3')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/workspace\/explore/)
  await page
    .getByRole('link', { name: /Record 3/ })
    .first()
    .click()
  await expect(page).toHaveURL(/entity=/)
  await check('open a record by name', { clicks: 1, keys: 2 })

  test.info().annotations.push({ type: 'top-task counts', description: results.join('; ') })
  console.log(results.join('\n'))
})

// spec: OVERSTORY-DESIGN-R010.1
// Reference: the production bundle under the real policy, headless software rendering, the
// synthetic fixture, 1440x900 and 390x844. Budgets are the numbers the row names.
// startupScriptKb: uncompressed script bytes a route loads until idle (the reference serves no compression).
const BUDGETS = { lcpMs: 2500, cls: 0.1, idleFrameP95Ms: 17, paletteMs: 200, startupScriptKb: 2500 }

for (const size of [
  { name: 'wide', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
])
  test(`performance_budgets ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    await prepare(page, 'light')
    await observeLoad(page)
    const over: string[] = []
    const report: string[] = []
    for (const screen of SCREENS) {
      await page.goto(screen.path)
      await page.waitForLoadState('networkidle')
      await expect(page.getByRole('heading').first()).toBeVisible()
      await page.waitForTimeout(1500)
      const load = await readLoad(page)
      const scriptKb = await page.evaluate(() =>
        Math.round(
          performance
            .getEntriesByType('resource')
            .filter(
              (entry) => (entry as PerformanceResourceTiming).initiatorType !== 'fetch' && entry.name.endsWith('.js'),
            )
            .reduce((sum, entry) => sum + (entry as PerformanceResourceTiming).encodedBodySize, 0) / 1024,
        ),
      )
      report.push(`${screen.name}: scripts ${scriptKb} kB`)
      if (scriptKb > BUDGETS.startupScriptKb)
        over.push(`${screen.name} loads ${scriptKb} kB of script > ${BUDGETS.startupScriptKb} kB`)
      report.push(`${screen.name}: LCP ${Math.round(load.lcp)} ms (${load.lcpElement}), CLS ${load.cls.toFixed(3)}`)
      if (load.lcp > BUDGETS.lcpMs)
        over.push(`${screen.name} LCP ${Math.round(load.lcp)} ms > ${BUDGETS.lcpMs} (${load.lcpElement})`)
      if (load.cls > BUDGETS.cls)
        over.push(`${screen.name} CLS ${load.cls.toFixed(3)} > ${BUDGETS.cls}: ${load.shifts.join(' | ')}`)
    }
    console.log(report.join('\n'))
    expect(over).toEqual([])
  })

test('performance_budgets idle frames and palette paint', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await prepare(page, 'light')
  const session = await page.context().newCDPSession(page)
  const over: string[] = []
  for (const screen of SCREENS.slice(0, 3)) {
    await page.goto(screen.path)
    await page.waitForLoadState('networkidle')
    await expect(page.getByRole('heading').first()).toBeVisible()
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await page.waitForTimeout(500)
    const p95 = await idleFrameP95(page)
    if (p95 > BUDGETS.idleFrameP95Ms)
      over.push(`${screen.name} idle frame p95 ${p95.toFixed(1)} ms > ${BUDGETS.idleFrameP95Ms}`)
    await session.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    // Key to paint: the time from the key event to the next frame that shows the dialog.
    const paint = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const start = performance.now()
          const watcher = new MutationObserver(() => {
            if (!document.querySelector('[role="dialog"] input')) return
            watcher.disconnect()
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - start)))
          })
          watcher.observe(document.body, { childList: true, subtree: true })
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
        }),
    )
    if (paint > BUDGETS.paletteMs)
      over.push(`${screen.name} palette paint ${paint.toFixed(0)} ms > ${BUDGETS.paletteMs}`)
    await page.keyboard.press('Escape')
  }
  expect(over).toEqual([])
})
