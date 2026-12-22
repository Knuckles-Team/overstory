// spec: OVERSTORY-API-R012.12
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import DashboardView, { groupServices, widgetCardBody } from '@/components/views/DashboardView'
import { widgetFields } from '@/lib/arbora-api/services'

const principal = vi.hoisted(() => ({ userKey: 'alice' }))
vi.mock('@/lib/auth', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/auth')>()
  return {
    ...original,
    useIdentity: () => ({
      identity: { userKey: principal.userKey, role: 'user', ssoConfigured: true, needsSignIn: false, raw: null },
      loading: false,
    }),
  }
})

const meta = { registry_digest: 'd', api_version: '1' }
const refusal = (code: string, status: number) =>
  Response.json({ ok: false, error: { code, source: 'arbora', message: code, retryable: false }, meta }, { status })

let children: Record<string, unknown>
let widget: () => Response
let statusRefused: boolean
let preferencesServed: boolean
let saved: Map<string, { value: Record<string, unknown>; version: number }>
let calls: { url: string; body: unknown }[]

function preferenceReply(
  url: string,
  who: string,
  body: { value: Record<string, unknown>; expected_version: number },
) {
  const entry = saved.get(who) ?? { value: {}, version: 0 }
  if (url.endsWith('preferences.get'))
    return Response.json({ ok: true, result: { value: { found: saved.has(who), ...entry } }, meta })
  saved.set(who, { value: body.value, version: entry.version + 1 })
  return Response.json({ ok: true, result: { value: { swapped: true, version: entry.version + 1 } }, meta })
}

async function answer(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = String(input)
  if (url === '/auth/session') return Response.json({ authenticated: true, csrf_token: `csrf:${principal.userKey}` })
  const body = JSON.parse(String(init?.body)) as never
  calls.push({ url, body })
  if (url.startsWith('/api/v1/ops/preferences.')) {
    if (!preferencesServed) return new Response('{}', { status: 404 })
    return preferenceReply(url, (init?.headers as Record<string, string>)['X-CSRF-Token'].replace('csrf:', ''), body)
  }
  if (url === '/api/v1/ops/fleet.status')
    return statusRefused
      ? refusal('UNAVAILABLE', 503)
      : Response.json({ ok: true, result: { value: { children } }, meta })
  if (url === '/api/v1/ops/ecosystem.widgets.read') return widget()
  return new Response('{}', { status: 404 })
}

const widgetReply = (rows: unknown[], degraded = false) =>
  Response.json({
    ok: true,
    result: { rows, degraded, source: 's', fetched_at: '2026-12-22T09:00:00Z' },
    meta,
  })

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  return render(
    <QueryClientProvider client={client}>
      <DashboardView />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  children = {
    'uptime-mcp': { state: 'up', mounted_tools: 4, restart_count: 2, title: 'Uptime', category: 'Observability' },
    records: { state: 'up', title: null, category: null },
    archive: { state: 'stopped' },
  }
  widget = () => widgetReply([{ key: 'monitors_up', value: 12 }])
  statusRefused = false
  preferencesServed = true
  saved = new Map()
  calls = []
  principal.userKey = 'alice'
  vi.stubGlobal('fetch', vi.fn(answer))
})
afterEach(() => vi.unstubAllGlobals())

describe('the service dashboard reads served operations', () => {
  it('lists every service with its state and reads its figures only when it is opened', async () => {
    renderDashboard()
    const card = await screen.findByRole('article', { name: 'Service Uptime' })
    expect(card).toHaveTextContent('up · 4 tools · 2 restarts')
    expect(screen.getAllByRole('article')).toHaveLength(3)
    expect(screen.getByRole('heading', { name: 'Observability' })).toBeVisible()
    expect(calls.some((call) => call.url.endsWith('ecosystem.widgets.read'))).toBe(false)

    fireEvent.click(within(card).getByRole('button'))
    expect(await within(card).findByText('12')).toBeVisible()
    expect(within(card).getByText('monitors up')).toBeVisible()
    const reads = calls.filter((call) => call.url.endsWith('ecosystem.widgets.read'))
    expect(reads.map((call) => call.body)).toEqual([{ widget: 'uptime_mcp' }])
  })

  it('says that a service is down when arbora answers with its last rows', async () => {
    widget = () => widgetReply([{ key: 'monitors_up', value: 3 }], true)
    renderDashboard()
    const card = await screen.findByRole('article', { name: 'Service records' })
    fireEvent.click(within(card).getByRole('button'))
    expect(await within(card).findByText(/last known figures/)).toBeVisible()
    expect(within(card).getByText('3')).toBeVisible()
  })

  it('keeps the other services when one figure read is refused', async () => {
    widget = () => refusal('SCOPE_REQUIRED', 403)
    renderDashboard()
    const card = await screen.findByRole('article', { name: 'Service records' })
    fireEvent.click(within(card).getByRole('button'))
    expect(await within(card).findByText('Your account may not read this service')).toBeVisible()
    expect(screen.getAllByRole('article')).toHaveLength(3)
  })

  it('never shows a failed list as an empty dashboard', async () => {
    statusRefused = true
    renderDashboard()
    expect(await screen.findByText('The services could not be read')).toBeVisible()
    expect(screen.queryByText('System Prompts')).not.toBeInTheDocument()
  })

  it('filters by name and says when nothing matches', async () => {
    renderDashboard()
    await screen.findByRole('article', { name: 'Service archive' })
    const search = screen.getByRole('textbox', { name: 'Search services...' })
    fireEvent.change(search, { target: { value: 'ARCH' } })
    expect(screen.getAllByRole('article')).toHaveLength(1)
    fireEvent.change(search, { target: { value: 'nothing' } })
    expect(screen.getByText('No service matches the search')).toBeVisible()
  })
})

describe('the figures of one service', () => {
  it('takes key and value rows as figures and counts any other rows', () => {
    expect(
      widgetFields([
        { key: 'up', value: 2 },
        { key: 'nested', value: {} },
      ]),
    ).toEqual({ up: 2 })
    expect(widgetFields([{ name: 'a' }, { name: 'b' }])).toEqual({ rows: 2 })
    expect(widgetFields([])).toEqual({ rows: 0 })
  })

  it('names the code of a failed read', () => {
    render(<>{widgetCardBody({ kind: 'error', code: 'INTERNAL' })}</>)
    expect(screen.getByRole('alert')).toHaveTextContent('The service did not answer (INTERNAL)')
  })

  it('groups by the stated category and puts connectors without one last', () => {
    const service = (id: string, category: string | null) => ({
      id,
      title: id,
      category,
      state: 'up',
      tools: null,
      restarts: null,
    })
    const groups = groupServices([service('a', null), service('b', 'Security'), service('c', 'Media')])
    expect(groups.map((group) => [group.name, group.services.map((member) => member.id)])).toEqual([
      ['Media', ['c']],
      ['Security', ['b']],
      ['Other', ['a']],
    ])
  })
})

// spec: OVERSTORY-APPS-R005.2
describe('DashboardView saved layout per principal (OVERSTORY-APPS-R005.2)', () => {
  const openSettings = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Customize dashboard' }))
  }
  const read = async (who: string) => {
    await waitFor(() => {
      expect(calls.some((call) => call.url.endsWith('preferences.get'))).toBe(true)
    })
    expect(principal.userKey).toBe(who)
  }

  it('two principals keep separate layouts', async () => {
    const first = renderDashboard()
    await openSettings()
    await read('alice')
    await screen.findAllByRole('article')
    fireEvent.click(await screen.findByRole('button', { name: 'Use 6 grid columns' }))
    await waitFor(() => {
      expect(saved.get('alice')?.value).toMatchObject({ dashboardLayout: { columns: 6 } })
    })
    first.unmount()

    calls = []
    principal.userKey = 'bob'
    const second = renderDashboard()
    await openSettings()
    await read('bob')
    expect(screen.getByRole('button', { name: 'Use 4 grid columns' })).toHaveAttribute('aria-pressed', 'true')
    expect(saved.has('bob')).toBe(false)
    second.unmount()

    principal.userKey = 'alice'
    renderDashboard()
    await openSettings()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Use 6 grid columns' })).toHaveAttribute('aria-pressed', 'true')
    })
  })

  it('absent operation shows not available', async () => {
    preferencesServed = false
    renderDashboard()
    expect(await screen.findByText('Saved layout is not available')).toBeInTheDocument()
    await openSettings()
    fireEvent.click(await screen.findByRole('button', { name: 'Use 6 grid columns' }))
    expect(saved.size).toBe(0)
  })
})
