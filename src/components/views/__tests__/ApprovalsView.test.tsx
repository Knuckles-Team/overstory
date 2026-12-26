import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ApprovalsView from '@/components/views/ApprovalsView'
import { refusalOf } from '@/lib/approvals'
import { ROUTE_REGISTRY } from '@/lib/nav-registry'

const ITEM = {
  approval_id: 'appr:1',
  state: 'pending',
  op: 'fleet.call',
  plan_digest: 'digest-1',
  call: { kind: 'connector_tool', target: 'demo', name: 'remove', arguments: { id: 'bed-3' } },
  asked_by: { id: 'person-1', kind: 'human', over: '' },
  expires_at_ms: 1_800_000_000_000,
  why_asked: 'This removes something.',
  approvers_needed: 1,
}
const ALLOWED = { allowed: true }

const META = { registry_digest: 'digest', api_version: 'v1' }
const ok = (result: unknown) => Response.json({ ok: true, result, meta: META })
const refused = (code: string, details: Record<string, unknown> = {}, status = 403) =>
  Response.json(
    {
      ok: false,
      error: { code, source: 'arbora', message: 'Request refused', retryable: false, details },
      meta: META,
    },
    { status },
  )

interface Sent {
  op: string
  body: Record<string, unknown>
}

let sent: Sent[]
let answers: Partial<Record<string, () => Response>>

beforeEach(() => {
  sent = []
  answers = {}
  const standard: Record<string, () => Response> = {
    'approvals.list': () => ok({ items: [ITEM] }),
    'approvals.get': () => ok({ item: { ...ITEM, decide: { approve: ALLOWED, deny: ALLOWED } } }),
    'approvals.bypass.get': () => ok({ on: false }),
    'approvals.decide': () => ok({ item: { ...ITEM, state: 'approved' }, changed: true }),
  }
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input)
      if (url === '/auth/session') return Promise.resolve(Response.json({ authenticated: true, csrf_token: 'csrf' }))
      const op = url.slice('/api/v1/ops/'.length)
      sent.push({ op, body: JSON.parse(String(init?.body)) as Record<string, unknown> })
      return Promise.resolve((answers[op] ?? standard[op])())
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const decisions = () => sent.filter((call) => call.op === 'approvals.decide').map((call) => call.body)

async function decide(button: 'Approve' | 'Refuse') {
  const user = userEvent.setup({ delay: null })
  render(<ApprovalsView />)
  await user.type(await screen.findByLabelText('Reason'), 'checked the bed')
  await user.click(screen.getByRole('button', { name: button }))
}

// spec: OVERSTORY-IDENTITY-R013
describe('ApprovalsView', () => {
  it('shows what is asked, by whom, why and what will run', async () => {
    render(<ApprovalsView />)
    expect(await screen.findByText('fleet.call')).toBeInTheDocument()
    expect(screen.getByText('Asked by person-1')).toBeInTheDocument()
    expect(screen.getByText('This removes something.')).toBeInTheDocument()
    expect(screen.getByText(/"name": "remove"/)).toBeInTheDocument()
  })

  it('decides only with a reason', async () => {
    render(<ApprovalsView />)
    expect(await screen.findByRole('button', { name: 'Approve' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Refuse' })).toBeDisabled()
    expect(decisions()).toEqual([])
  })

  it.each([
    ['Approve', 'approved'],
    ['Refuse', 'denied'],
  ] as const)('%s sends the decision bound to what was shown', async (button, decision) => {
    await decide(button)
    await waitFor(() => {
      expect(decisions()).toEqual([
        { approval_id: 'appr:1', decision, plan_digest: 'digest-1', reason: 'checked the bed' },
      ])
    })
  })

  it('offers a new sign-in and keeps the request when the last one is too old', async () => {
    answers['approvals.decide'] = () =>
      refused('SELF_APPROVAL', { reason: 'second_factor_too_old', next_step: 'sign in again' })
    await decide('Approve')
    expect(await screen.findByRole('link', { name: 'Sign in again' })).toHaveAttribute(
      'href',
      '/auth/login?next=%2Fapprovals',
    )
    expect(screen.getByText('fleet.call')).toBeInTheDocument()
    expect(decisions()).toHaveLength(1)
  })

  const console_url = '/console/approve/appr:1'

  it('links to the confirmation that a refusal names', async () => {
    answers['approvals.decide'] = () =>
      refused('APPROVAL_REQUIRED', { reason: 'approval_client_unknown', console_url })
    await decide('Approve')
    expect(await screen.findByRole('link', { name: 'Confirm with a new sign-in' })).toHaveAttribute(
      'href',
      console_url,
    )
  })

  it('reads the same link from the answer that arbora gives before a decision', () => {
    const before = { code: 'SELF_APPROVAL', reason: 'second_factor_too_old', console_url }
    expect(refusalOf('appr:1', before).link).toEqual({ href: console_url, label: 'Confirm with a new sign-in' })
  })

  it('follows no other address', async () => {
    answers['approvals.decide'] = () =>
      refused('SELF_APPROVAL', { reason: 'second_factor_too_old', console_url: 'https://elsewhere.example/x' })
    await decide('Approve')
    expect(await screen.findByRole('link', { name: 'Sign in again' })).toBeInTheDocument()
  })

  it('says that someone else has to decide, with no sign-in', async () => {
    answers['approvals.get'] = () =>
      ok({
        item: {
          ...ITEM,
          decide: {
            approve: { allowed: false, code: 'SELF_APPROVAL', reason: 'another_approver_exists' },
            deny: ALLOWED,
          },
        },
      })
    render(<ApprovalsView />)
    expect(await screen.findByText(/Someone else has to decide/)).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
  })

  it.each(['approval_client_unknown', 'decider_not_linked', 'decider_not_approver', 'two_people_not_recordable'])(
    'shows the reason and the next step of %s',
    async (reason) => {
      answers['approvals.decide'] = () => refused('APPROVAL_REQUIRED', { reason, next_step: 'ask an administrator' })
      await decide('Approve')
      expect(await screen.findByRole('alert')).toHaveTextContent(`${reason}. Next step: ask an administrator.`)
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    },
  )

  it('never shows an unread or forbidden queue as an empty one', async () => {
    answers['approvals.list'] = () => refused('UNAVAILABLE', {}, 503)
    render(<ApprovalsView />)
    expect(await screen.findByText(/approval queue could not be fetched/)).toBeInTheDocument()
    cleanup()
    answers['approvals.list'] = () => refused('SCOPE_REQUIRED')
    render(<ApprovalsView />)
    expect(await screen.findByText(/may not see approvals/)).toBeInTheDocument()
    expect(screen.queryByText('No pending approvals.')).not.toBeInTheDocument()
  })

  it('warns while own requests run without a decision, also when the queue could not be read', async () => {
    answers['approvals.bypass.get'] = () => ok({ on: true, until_ms: 1_800_000_000_000 })
    answers['approvals.list'] = () => refused('UNAVAILABLE', {}, 503)
    render(<ApprovalsView />)
    expect(
      await screen.findByText(/own requests are switched off until .*Requests of others still wait/),
    ).toBeInTheDocument()
    expect(screen.getByText('arbora-identity bypass off')).toBeInTheDocument()
  })

  it('is open to a reader in the navigation', () => {
    const route = ROUTE_REGISTRY.find((entry) => entry.path === '/approvals')
    expect(route?.minRole).toBe('reader')
  })
})
