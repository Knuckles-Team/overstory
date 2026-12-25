import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ConsoleApproveView from '@/components/views/ConsoleApproveView'

const META = { registry_digest: 'digest', api_version: 'v1' }
const ok = (result: unknown) => Response.json({ ok: true, result, meta: META })
const ID = 'appr:1'
const CONFIRMATION = {
  approval_id: ID,
  op: 'payments.send',
  title: 'Send a payment',
  call: {
    kind: 'connector_tool',
    target: 'payments',
    name: 'send',
    arguments: { amount: '12.50', currency: 'EUR', recipient: 'the nursery' },
    note: null,
  },
  plan_digest: 'digest-1',
  decision: 'approved',
  asked_by: { id: 'person-1', kind: 'agent', over: 'agent run' },
  asked_at_ms: 1_800_000_000_000,
  why_asked: 'This moves money.',
  way: 'sign_in',
  signed_in: false,
  money: true,
}

let posted: string[]
let bodies: unknown[]
let reads: number
let confirmation: typeof CONFIRMATION
let confirm: () => Response

beforeEach(() => {
  posted = []
  bodies = []
  reads = 0
  confirmation = CONFIRMATION
  confirm = () => ok({ item: {}, changed: true })
  window.history.replaceState(null, '', `/console/approve/${ID}`)
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input)
      if (url === '/auth/session') return Promise.resolve(Response.json({ authenticated: true, csrf_token: 'csrf' }))
      const path = url.replace('/api/v1/console/approvals/appr%3A1', '')
      if (init?.method !== 'POST') {
        reads += 1
        return Promise.resolve(ok(confirmation))
      }
      posted.push(path)
      if (typeof init.body === 'string') bodies.push(JSON.parse(init.body))
      if (path === '/sign-in') return Promise.resolve(ok({ address: 'https://provider.example/sign-in' }))
      return Promise.resolve(confirm())
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

// spec: OVERSTORY-IDENTITY-R013
describe('ConsoleApproveView', () => {
  it('shows whose request it is and every argument, and sends nothing by itself', async () => {
    render(<ConsoleApproveView />)
    expect(await screen.findByText(/Asked by person-1 \(agent, agent run\)/)).toBeInTheDocument()
    expect(screen.getByText('This moves money.')).toBeInTheDocument()
    expect(screen.getByText('This request pays or can pay.')).toBeInTheDocument()
    expect(screen.getByText('12.50')).toBeInTheDocument()
    expect(screen.getByText('EUR')).toBeInTheDocument()
    expect(screen.getByText('the nursery')).toBeInTheDocument()
    expect(posted).toEqual([])
  })

  it('sends the person to the provider on their click', async () => {
    const leave = vi.fn()
    render(<ConsoleApproveView leave={leave} />)
    await userEvent.setup({ delay: null }).click(await screen.findByRole('button', { name: 'Sign in to approve' }))
    expect(leave).toHaveBeenCalledWith('https://provider.example/sign-in')
    expect(posted).toEqual(['/sign-in'])
  })

  it('approves on the click after the return', async () => {
    confirmation = { ...CONFIRMATION, signed_in: true }
    render(<ConsoleApproveView />)
    await userEvent.setup({ delay: null }).click(await screen.findByRole('button', { name: 'Approve this request' }))
    expect(await screen.findByText('Request approved.')).toBeInTheDocument()
    expect(posted).toEqual(['/confirm'])
    expect(bodies).toEqual([{ plan_digest: 'digest-1' }])
  })

  it('shows the refusal and asks for a new sign-in', async () => {
    confirmation = { ...CONFIRMATION, signed_in: true }
    confirm = () =>
      Response.json(
        {
          ok: false,
          error: { code: 'SELF_APPROVAL', source: 'arbora', message: 'This sign-in is too old.', retryable: false },
          meta: META,
        },
        { status: 403 },
      )
    render(<ConsoleApproveView />)
    await userEvent.setup({ delay: null }).click(await screen.findByRole('button', { name: 'Approve this request' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This sign-in is too old.')
    expect(screen.getByRole('button', { name: 'Sign in to approve' })).toBeInTheDocument()
    expect(screen.queryByText('Request approved.')).not.toBeInTheDocument()
  })

  it('reads the request again when it changed', async () => {
    confirmation = { ...CONFIRMATION, signed_in: true }
    confirm = () =>
      Response.json(
        {
          ok: false,
          error: { code: 'PLAN_MISMATCH', source: 'arbora', message: 'The request changed.', retryable: false },
          meta: META,
        },
        { status: 409 },
      )
    render(<ConsoleApproveView />)
    await userEvent.setup({ delay: null }).click(await screen.findByRole('button', { name: 'Approve this request' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The request changed.')
    expect(await screen.findByRole('button', { name: 'Approve this request' })).toBeInTheDocument()
    expect(reads).toBe(2)
  })
})
