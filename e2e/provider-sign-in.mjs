// The browser half of a provider sign-in: reads one JSON request from stdin and
// prints what the signed-in and the signed-out browser saw.
import { text } from 'node:stream/consumers'
import { chromium } from '@playwright/test'

const { origin, page: login, username, password } = JSON.parse(await text(process.stdin))
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  // The browser's own cookies, whichever origin the page is on.
  const read = async (path) => {
    const response = await page.context().request.get(origin + path)
    return { status: response.status(), body: await response.json() }
  }
  const before = await read('/api/lifecycle')
  // An anonymous browser goes straight to the login page of the provider.
  await page.goto(origin)
  await page.locator(login.username).fill(username)
  await page.locator(login.password).fill(password)
  await page.locator(login.submit).click()
  await page.waitForURL((url) => url.origin === origin)
  const session = await read('/auth/session')
  const lifecycle = await read('/api/lifecycle')
  await page.goto(`${origin}/auth/logout`)
  const after = await read('/api/lifecycle')
  console.log(JSON.stringify({ before, session, lifecycle, after }))
} finally {
  await browser.close()
}
