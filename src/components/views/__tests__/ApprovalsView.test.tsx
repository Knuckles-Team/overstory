import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ApprovalsView from '@/components/views/ApprovalsView'
import { ROUTE_REGISTRY } from '@/lib/nav-registry'

const ITEM = {
  id: 'appr:1',
  approval_id: 'appr:1',
  op: 'fleet.call',
  proposer: 'person-1',
  expires_at_ms: 1_800_000_000_000,
  request: { server: 'demo', tool: 'remove' },
}
const CODE = '123 456'

interface Sent {
  url: string
  body: Record<string, unknown> | null
}

let sent: Sent[]
let queue: () => Response
let answers: Response[]

function refusal(message: string, details: Record<string, unknown> = {}, status = 409): Response {
  return Response.json({ status: 'error', message, details }, { status })
}

beforeEach(() => {
  sent = []
  answers = []
  queue = () => Response.json({ pending: [ITEM] })
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input)
      const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : null
      sent.push({ url, body })
      return Promise.resolve(body ? (answers.shift() ?? Response.json({ status: 'success' })) : queue())
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})

const storedText = () =>
  [localStorage, sessionStorage].flatMap((store) => Object.keys(store).map((key) => store.getItem(key))).join()
const decisions = () => sent.filter((call) => call.body !== null)
const codeField = () => screen.getByLabelText<HTMLInputElement>(/Code from your authenticator/)

async function approve(...replies: Response[]) {
  answers = replies
  const user = userEvent.setup({ delay: null })
  render(<ApprovalsView />)
  await user.click(await screen.findByText('Approve'))
  return user
}

// spec: OVERSTORY-IDENTITY-R013
describe('ApprovalsView', () => {
  it('shows what is asked, by whom and what will run', async () => {
    render(<ApprovalsView />)
    expect(await screen.findByText('fleet.call')).toBeInTheDocument()
    expect(screen.getByText('Asked by person-1')).toBeInTheDocument()
    expect(screen.getByText(/"tool": "remove"/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Code from your authenticator/)).not.toBeInTheDocument()
  })

  it('asks for the code only after the refusal and sends it once in the body', async () => {
    const user = await approve(refusal('SECOND_FACTOR_REQUIRED'), Response.json({ status: 'success' }))
    expect(await screen.findByText(/Enter the code of your second factor/)).toBeInTheDocument()
    expect(codeField()).toHaveAttribute('autocomplete', 'one-time-code')
    await user.type(codeField(), CODE)
    await user.click(screen.getByText('Approve with this code'))
    await waitFor(() => {
      expect(screen.queryByLabelText(/Code from your authenticator/)).not.toBeInTheDocument()
    })
    expect(decisions().map((call) => call.body)).toEqual([
      { job_id: 'appr:1', decision: 'approved' },
      { job_id: 'appr:1', decision: 'approved', second_factor_code: '123456' },
    ])
    expect(sent.some((call) => call.url.includes('123456'))).toBe(false)
    expect(storedText()).not.toContain('123456')
  })

  it.each([
    ['SECOND_FACTOR_INVALID', {}, /not accepted/],
    ['SECOND_FACTOR_USED', {}, /used already/],
    ['SECOND_FACTOR_WAIT', { retry_at_ms: 1_800_000_000_000 }, /try again at/],
    ['SECOND_FACTOR_WAIT', {}, /in a few minutes/],
    ['SECOND_FACTOR_RECOVERY_NOT_ALLOWED', {}, /was not used up/],
    ['SECOND_FACTOR_UNAVAILABLE', {}, /could not be checked/],
  ])('clears the code after %s and keeps the request', async (message, details, text) => {
    const user = await approve(refusal('SECOND_FACTOR_REQUIRED'), refusal(message, details))
    await user.type(await screen.findByLabelText(/Code from your authenticator/), CODE)
    await user.click(screen.getByText('Approve with this code'))
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(codeField().value).toBe('')
    expect(screen.getByText('fleet.call')).toBeInTheDocument()
  })

  it('sends a recovery code in capitals without its hyphens', async () => {
    const user = await approve(refusal('SECOND_FACTOR_REQUIRED'))
    await user.type(await screen.findByLabelText(/Code from your authenticator/), 'abcd-efgh-jkmn-pqrs')
    await user.click(screen.getByText('Approve with this code'))
    await waitFor(() => {
      expect(decisions()[1]?.body?.second_factor_code).toBe('ABCDEFGHJKMNPQRS')
    })
  })

  it('names the command and shows no field while no second factor is set up', async () => {
    const command = 'arbora-identity enroll-second-factor --provider demo --subject person-1'
    await approve(refusal('SECOND_FACTOR_NOT_ENROLLED', { next_step: command }))
    expect(await screen.findByText(command)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Code from your authenticator/)).not.toBeInTheDocument()
  })

  it.each([
    ['SECOND_FACTOR_NOT_ALLOWED', /Only a person who is signed in directly/],
    ['SECOND_FACTOR_NEW_RULE', /not accepted \(SECOND_FACTOR_NEW_RULE\)/],
  ])('asks for no code after %s', async (message, text) => {
    await approve(refusal(message, {}, 403))
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Code from your authenticator/)).not.toBeInTheDocument()
  })

  it('says why arbora refused for any other reason', async () => {
    await approve(refusal('FORBIDDEN', { reason: 'proposer_not_linked', next_step: 'link the account' }, 403))
    expect(await screen.findByText(/proposer_not_linked\. Next step: link the account/)).toBeInTheDocument()
  })

  it('never shows an unread or forbidden queue as an empty one', async () => {
    queue = () => Response.json({ pending: [], note: 'unavailable' })
    render(<ApprovalsView />)
    expect(await screen.findByText(/approval queue could not be fetched/)).toBeInTheDocument()
    cleanup()
    queue = () => Response.json({ error: 'forbidden' }, { status: 403 })
    render(<ApprovalsView />)
    expect(await screen.findByText(/may not see approvals/)).toBeInTheDocument()
    expect(screen.queryByText('No pending approvals.')).not.toBeInTheDocument()
  })

  it('warns while own requests run without a decision, also when the queue could not be read', async () => {
    queue = () =>
      Response.json({ pending: [], note: 'unavailable', bypass: { active: true, until_ms: 1_800_000_000_000 } })
    render(<ApprovalsView />)
    expect(
      await screen.findByText(/own requests are switched off until .*Requests of others still wait/),
    ).toBeInTheDocument()
    expect(screen.getByText('arbora-identity bypass off')).toBeInTheDocument()
    cleanup()
    queue = () => Response.json({ pending: [ITEM] })
    render(<ApprovalsView />)
    expect(await screen.findByText('fleet.call')).toBeInTheDocument()
    expect(screen.queryByText(/are switched off/)).not.toBeInTheDocument()
  })

  it('is open to a reader in the navigation', () => {
    const route = ROUTE_REGISTRY.find((entry) => entry.path === '/approvals')
    expect(route?.minRole).toBe('reader')
  })
})
