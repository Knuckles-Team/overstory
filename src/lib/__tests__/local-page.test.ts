// spec: OVERSTORY-IDENTITY-R015
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveIdentity } from '@/lib/auth'
import { installPageSession, PAGE_HEADER } from '@/lib/csrf'
import { splitEvents } from '@/lib/event-stream'
import { startLocalPage } from '@/lib/local-page'

const CODE = 'a'.repeat(43)

interface Sent {
  url: string
  headers: Headers
  body: unknown
}

let sent: Sent[]

function host(answer: () => Response) {
  sent = []
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : input.toString()
      sent.push({ url, headers: new Headers(init?.headers), body: init?.body })
      return Promise.resolve(url === '/local/session' ? answer() : new Response('{}'))
    }),
  )
}

beforeEach(() => {
  window.sessionStorage.clear()
  window.history.replaceState(null, '', '/')
})

afterEach(() => {
  installPageSession(null)
  vi.unstubAllGlobals()
})

describe('the page of a local install', () => {
  it('changes the code of its address for a session and proves itself with it', async () => {
    host(() => new Response(JSON.stringify({ session: 'page-session' })))
    window.history.replaceState(null, '', `/chat?conversation=1#code=${CODE}`)
    await startLocalPage()
    expect(window.location.href).not.toContain(CODE)
    expect(window.location.pathname + window.location.search).toBe('/chat?conversation=1')
    expect(sent[0]).toMatchObject({ url: '/local/session', body: JSON.stringify({ code: CODE }) })

    await window.fetch('/api/v1/ops/chats.list')
    await window.fetch('https://elsewhere.example/api')
    expect(sent[1].headers.get(PAGE_HEADER)).toBe('page-session')
    expect(sent[2].headers.get(PAGE_HEADER)).toBeNull()
  })

  it('keeps its session when the page is loaded again', async () => {
    host(() => new Response(JSON.stringify({ session: 'page-session' })))
    window.history.replaceState(null, '', `/#code=${CODE}`)
    await startLocalPage()
    installPageSession(null)
    await startLocalPage()
    expect(sent.filter((request) => request.url === '/local/session')).toHaveLength(1)
    await window.fetch('/auth/session')
    expect(sent.at(-1)?.headers.get(PAGE_HEADER)).toBe('page-session')
  })

  it('takes a refused code out of the address as well and sends nothing', async () => {
    host(() => new Response('{}', { status: 401 }))
    window.history.replaceState(null, '', `/#code=${CODE}`)
    await startLocalPage()
    expect(window.location.hash).toBe('')
    await window.fetch('/api/x')
    expect(sent.at(-1)?.headers.get(PAGE_HEADER)).toBeNull()
  })

  it('leaves every other address alone', async () => {
    host(() => new Response('{}'))
    window.history.replaceState(null, '', '/docs#install')
    await startLocalPage()
    expect(window.location.hash).toBe('#install')
    expect(sent).toHaveLength(0)
  })
})

it('asks for a new address when the host no longer knows the page', () => {
  const refusal = { code: 'LOCAL_SECRET_REQUIRED', message: 'Run: arbora open --port 8080' }
  const refused = resolveIdentity({ authenticated: false, mode: 'none', roles: [], refusal }, true)
  expect(refused.needsSignIn).toBe(true)
  const person = { authenticated: true, mode: 'none', roles: [], webui_role: 'admin', subject: 'anonymous' } as const
  expect(resolveIdentity({ ...person, roles: [] }, true)).toMatchObject({ role: 'admin', needsSignIn: false })
})

it('reads whole events and keeps the rest', () => {
  expect(splitEvents(': hello\n\ndata: {"a":1}\r\n\r\ndata: x\ndata: y\n\ndata: half')).toEqual({
    events: ['{"a":1}', 'x\ny'],
    rest: 'data: half',
  })
})
