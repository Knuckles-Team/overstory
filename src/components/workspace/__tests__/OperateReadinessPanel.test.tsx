// spec: OVERSTORY-APPS-R049.1.2 OVERSTORY-API-R012.12
import { useState } from 'react'
import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/__tests__/fixtures'
import { OperateReadinessPanel } from '@/components/workspace/OperateReadinessPanel'
import { readinessOf, readOperateReadiness } from '@/lib/operate-readiness'

const DOCTOR = '/api/v1/ops/ops.doctor'
const meta = { registry_digest: 'd', api_version: 'v1' }
let status: number
let report: unknown
/** Replaces the next answer of `ops.doctor`. */
let next: (() => Promise<Response>) | null

const degraded = {
  tenant: 'test',
  status: 'degraded',
  checks: {
    engine: { status: 'ok' },
    custom: { status: 'warn', detail: { pending: 3 }, remediation: 'wait' },
    ranking: 'text',
  },
}
const reply = () =>
  status === 200
    ? Response.json({ ok: true, result: { value: report }, meta })
    : Response.json(
        { ok: false, error: { code: 'REFUSED', source: 'arbora', message: 'no', retryable: false }, meta },
        { status },
      )
const fetcher = vi.fn((url: string) => {
  if (url === '/auth/session') return Promise.resolve(Response.json({ authenticated: true, csrf_token: 'c' }))
  const answer = next
  next = null
  return answer ? answer() : Promise.resolve(reply())
})
const probes = () => fetcher.mock.calls.filter(([url]) => url === DOCTOR).length

beforeEach(() => {
  status = 200
  report = degraded
  next = null
  fetcher.mockClear()
  vi.stubGlobal('fetch', fetcher)
})
afterEach(() => vi.unstubAllGlobals())

it('shows each check with its complete evidence and reads again on request', async () => {
  renderWithProviders(<OperateReadinessPanel generation="first" />)
  expect(await screen.findByText('Backend readiness: degraded')).toBeVisible()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'engine: ready' })).toBeVisible()
  expect(screen.getByRole('region', { name: 'Degraded checks' })).toHaveTextContent('custom')
  fireEvent.click(screen.getByRole('button', { name: 'custom: degraded' }))
  const evidence = within(screen.getByRole('region', { name: 'Readiness check custom' }))
  expect(evidence.getByText(/"pending": 3/)).toHaveTextContent('remediation')

  report = { tenant: 'test', status: 'healthy', checks: { engine: { status: 'ok' } } }
  fireEvent.click(screen.getByRole('button', { name: 'Reprobe readiness' }))
  expect(await screen.findByText('Backend readiness: healthy')).toBeVisible()
  expect(screen.queryByRole('region', { name: 'Readiness check custom' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'custom: degraded' })).not.toBeInTheDocument()
})

it('never calls a check ready whose status is not known', () => {
  const now = new Date('2026-12-22T09:00:00Z')
  const read = readinessOf(
    { status: 'healthy', checks: { a: 'text', b: { status: 'constructor' }, c: { status: 'fail' }, d: null } },
    now,
  )
  expect(Object.values(read.checks).map((check) => check.state)).toEqual([
    'unknown',
    'unknown',
    'unavailable',
    'unknown',
  ])
  expect(read.failed).toEqual(['c'])
  expect(read.readAt).toBe('2026-12-22T09:00:00.000Z')
})

it('withdraws prior evidence on refusal and recovers only after a fresh read', async () => {
  renderWithProviders(<OperateReadinessPanel generation="first" />)
  await screen.findByText('Backend readiness: degraded')
  status = 403
  fireEvent.click(screen.getByRole('button', { name: 'Reprobe readiness' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('access was denied')
  expect(screen.queryByText(/Backend readiness:/)).not.toBeInTheDocument()
  status = 200
  fireEvent.click(screen.getByRole('button', { name: 'Reprobe readiness' }))
  expect(await screen.findByText('Backend readiness: degraded')).toBeVisible()
})

it('retires selection and data while a different admission is loading', async () => {
  function Harness() {
    const [generation, setGeneration] = useState('first')
    return (
      <>
        <button
          onClick={() => {
            setGeneration('second')
          }}
        >
          Change admission
        </button>
        <OperateReadinessPanel generation={generation} />
      </>
    )
  }
  renderWithProviders(<Harness />)
  fireEvent.click(await screen.findByRole('button', { name: 'custom: degraded' }))
  next = () =>
    new Promise<Response>(() => {
      /* The new admission stays pending. */
    })
  fireEvent.click(screen.getByRole('button', { name: 'Change admission' }))
  expect(screen.queryByText('Backend readiness: degraded')).not.toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Readiness check custom' })).not.toBeInTheDocument()
})

it('prevents duplicate reprobes and retires the selected evidence while a read is pending', async () => {
  renderWithProviders(<OperateReadinessPanel generation="first" />)
  fireEvent.click(await screen.findByRole('button', { name: 'custom: degraded' }))
  let release!: (response: Response) => void
  next = () =>
    new Promise<Response>((resolve) => {
      release = resolve
    })
  const button = screen.getByRole('button', { name: 'Reprobe readiness' })
  fireEvent.click(button)
  expect(button).toBeDisabled()
  expect(screen.queryByRole('region', { name: 'Readiness check custom' })).not.toBeInTheDocument()
  fireEvent.click(button)
  await vi.waitFor(() => {
    expect(probes()).toBe(2)
  })
  release(reply())
  await screen.findByText('Backend readiness: degraded')
  expect(button).toBeEnabled()
  expect(probes()).toBe(2)
})

it.each([
  [503, 'does not answer the readiness checks'],
  [401, 'access was denied'],
  [403, 'access was denied'],
  [500, 'could not be retrieved'],
])('gives HTTP %s its own message and no readiness state', async (code, message) => {
  status = code
  renderWithProviders(<OperateReadinessPanel generation="first" />)
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
  expect(screen.queryByText(/Backend readiness:/)).not.toBeInTheDocument()
})

it('refuses an answer of another shape', async () => {
  report = { checks: {} }
  await expect(readOperateReadiness()).rejects.toMatchObject({ kind: 'invalid' })
})

it('tells an interrupted read from a cancelled one', async () => {
  next = () => Promise.reject(new TypeError('interrupted'))
  await expect(readOperateReadiness()).rejects.toMatchObject({ kind: 'transport' })
  const aborted = new DOMException('cancelled', 'AbortError')
  next = () => Promise.reject(aborted)
  await expect(readOperateReadiness()).rejects.toBe(aborted)
})
