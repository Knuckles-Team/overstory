/**
 * The page of a local install without a sign-in.
 *
 * `arbora open` prints an address with a one-time code behind the `#`, which no
 * server log ever sees. The page takes the code out of the address, changes it for
 * a page session and sends that with each request (`csrf.ts`). The session stays in
 * this tab: another program or another site has no way to it.
 */
import { installPageSession } from './csrf'

const STORAGE_KEY = 'arbora-page-session'
const CODE = /^#code=([A-Za-z0-9_-]{16,512})$/

function remembered(): string | null {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/** The code of the address, which no longer holds it afterwards. */
function takeCode(): string | null {
  const code = CODE.exec(window.location.hash)?.[1] ?? null
  if (code) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
  return code
}

async function exchange(code: string): Promise<string | null> {
  try {
    const answer = await fetch('/local/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!answer.ok) return null
    const body = (await answer.json()) as { session?: unknown }
    return typeof body.session === 'string' && body.session ? body.session : null
  } catch {
    return null
  }
}

/** Runs once before the first render. Does nothing on a page that has a sign-in. */
export async function startLocalPage(): Promise<void> {
  const code = takeCode()
  const session = (code ? await exchange(code) : null) ?? remembered()
  if (!session) return
  installPageSession(session)
  try {
    window.sessionStorage.setItem(STORAGE_KEY, session)
  } catch {
    // Without storage the session lasts until the page is loaded again.
  }
}
