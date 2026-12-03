// spec: OVERSTORY-DESIGN-R002.3
import type { Page } from '@playwright/test'

export interface ContrastFinding {
  text: string
  selector: string
  ratio: number
  required: number
  fg: string
  bg: string
}

interface Run {
  text: string
  selector: string
  rect: [number, number, number, number]
  color: [number, number, number, number]
  opacity: number
  required: number
}

/**
 * Measures the composited contrast of every visible text run on the current screen.
 * Each run's color, opacity and size are read first, with transitions and animations
 * stopped so the settled value is read. The page is then screenshotted with all text made
 * transparent, so the backdrop pixels are exactly what the browser composited (glass,
 * gradient, photograph, canvas) under each run. The run's color, with its alpha and its
 * ancestors' opacity, is composited over the worst sampled pixel. Large text (24 px, or
 * 18.66 px bold) needs 3:1, other text 4.5:1.
 */
export async function scanTextContrast(
  page: Page,
): Promise<{ checked: number; findings: ContrastFinding[]; lowest: number }> {
  const runs: Run[] = await page.evaluate(() => {
    const still = new CSSStyleSheet()
    still.replaceSync('*,*::before,*::after{transition:none!important;animation:none!important}')
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, still]
    ;(window as unknown as { __still: CSSStyleSheet }).__still = still
    void document.body.offsetHeight
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    pen.canvas.width = pen.canvas.height = 1
    const parse = (css: string): [number, number, number, number] => {
      pen.clearRect(0, 0, 1, 1)
      pen.fillStyle = '#000'
      pen.fillStyle = css
      pen.fillRect(0, 0, 1, 1)
      const d = pen.getImageData(0, 0, 1, 1).data
      return [d[0], d[1], d[2], d[3] / 255]
    }
    const describe = (el: Element) => {
      const id = el.id ? `#${el.id}` : ''
      const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''
      return `${el.tagName.toLowerCase()}${id}${cls ? '.' + cls : ''}`
    }
    const out: Run[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim() ?? ''
      const el = node.parentElement
      if (
        !text ||
        !el ||
        el.closest('script,style,noscript,[hidden],[aria-hidden="true"],[disabled],[aria-disabled="true"]')
      )
        continue
      const style = getComputedStyle(el)
      if (style.visibility !== 'visible' || style.display === 'none') continue
      let opacity = 1
      for (let n: Element | null = el; n; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity)
      if (opacity < 0.05) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const rect = range.getBoundingClientRect()
      let left = Math.max(rect.left, 0)
      let top = Math.max(rect.top, 0)
      let right = Math.min(rect.right, window.innerWidth)
      let bottom = Math.min(rect.bottom, window.innerHeight)
      // Text clipped by a scrolling or hidden-overflow ancestor is not on screen.
      for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
        const o = getComputedStyle(n)
        if ([o.overflowX, o.overflowY].every((v) => v === 'visible')) continue
        const box = n.getBoundingClientRect()
        if (o.overflowX !== 'visible') {
          left = Math.max(left, box.left)
          right = Math.min(right, box.right)
        }
        if (o.overflowY !== 'visible') {
          top = Math.max(top, box.top)
          bottom = Math.min(bottom, box.bottom)
        }
      }
      if (right - left < 3 || bottom - top < 3) continue
      const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)
      if (!hit || !(el.contains(hit) || hit.contains(el))) continue
      const size = parseFloat(style.fontSize)
      const bold = Number(style.fontWeight) >= 700
      out.push({
        text: text.slice(0, 40),
        selector: describe(el) + '@' + [left, top, right, bottom].map(Math.round).join(','),
        rect: [left, top, right, bottom],
        color: parse(style.color),
        opacity,
        required: size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5,
      })
    }
    return out
  })
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(
      '*,*::before,*::after,*::placeholder{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important;text-decoration-color:transparent!important}',
    )
    ;(window as unknown as { __hide: CSSStyleSheet }).__hide = sheet
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  })
  const shot = (await page.screenshot({ animations: 'disabled', caret: 'hide' })).toString('base64')
  await page.evaluate(() => {
    const w = window as unknown as { __hide: CSSStyleSheet; __still: CSSStyleSheet }
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== w.__hide && s !== w.__still)
  })
  const { findings, lowest } = await page.evaluate(
    async ([png, list]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png as string}`
      await image.decode()
      const scale = image.naturalWidth / window.innerWidth
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const context = canvas.getContext('2d', { willReadFrequently: true })!
      context.drawImage(image, 0, 0)
      const lin = (v: number) => {
        const c = v / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      }
      const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
      const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      const out: ContrastFinding[] = []
      let lowest = Infinity
      for (const run of list as Run[]) {
        const [left, top, right, bottom] = run.rect
        const [fr, fg, fb, fa] = run.color
        const a = fa * run.opacity
        let worst = Infinity
        let worstBg = ''
        let worstFg = ''
        for (let ix = 0; ix < 8; ix++)
          for (let iy = 0; iy < 3; iy++) {
            const x = Math.min(Math.floor((left + ((right - left) * (ix + 0.5)) / 8) * scale), canvas.width - 1)
            const y = Math.min(Math.floor((top + ((bottom - top) * (iy + 0.5)) / 3) * scale), canvas.height - 1)
            const [br, bg, bb] = context.getImageData(x, y, 1, 1).data
            const r = fr * a + br * (1 - a)
            const g = fg * a + bg * (1 - a)
            const b = fb * a + bb * (1 - a)
            const value = ratio(lum(r, g, b), lum(br, bg, bb))
            if (value < worst) {
              worst = value
              worstBg = `rgb(${br},${bg},${bb})`
              worstFg = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`
            }
          }
        lowest = Math.min(lowest, worst / (run.required / 4.5))
        if (worst < run.required)
          out.push({
            text: run.text,
            selector: run.selector,
            ratio: Math.round(worst * 100) / 100,
            required: run.required,
            fg: worstFg,
            bg: worstBg,
          })
      }
      return { findings: out, lowest: Math.round(lowest * 100) / 100 }
    },
    [shot, runs] as const,
  )
  return { checked: runs.length, findings, lowest }
}
