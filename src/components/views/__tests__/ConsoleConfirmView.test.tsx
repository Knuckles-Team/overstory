import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { matchRoute } from '@/lib/nav-registry'
import ConsoleConfirmView from '../ConsoleConfirmView'

/**
 * The `console.confirm` deep link (requirement OVERSTORY-API-R007, part of
 * OVERSTORY-API-R001): the real component against a stubbed `fetch`, exercising
 * the shared `exchange` transport end to end.
 */

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState({}, '', '/')
})

describe('console confirmation route (OVERSTORY-API-R007)', () => {
  it('is registered as a deep link', () => {
    expect(matchRoute(`/console/confirm/arbora_plan:${'a'.repeat(48)}`)?.route.id).toBe('console.confirm')
  })

  // spec: OVERSTORY-API-R007
  it('rejects malformed plan refs without a network call', () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    window.history.replaceState({}, '', '/console/confirm/invalid')
    render(<ConsoleConfirmView />)
    expect(screen.getByRole('alert').textContent).toContain('Invalid confirmation reference')
    expect(fetcher).not.toHaveBeenCalled()
  })

  const PLAN = `arbora_plan:${'b'.repeat(48)}`
  const PATH = `/api/v1/console/confirmations/${encodeURIComponent(PLAN)}`
  const HELD = { plan_ref: PLAN, op: 'ops.backup', title: 'Back up the store', preview: { label: 'before' } }
  const meta = { registry_digest: 'digest', api_version: 'v1' }

  /** Arbora's answers in turn; each is asked for after one read of the session. */
  function arbora(...answers: { status?: number; body: Record<string, unknown> }[]) {
    const waiting = [...answers]
    const fetcher = vi.fn(async (address: string, _request?: RequestInit) => {
      if (address === '/auth/session')
        return { ok: true, json: async () => ({ authenticated: true, csrf_token: 'csrf' }) }
      const next = waiting.shift()
      const status = next?.status ?? 200
      return { ok: status === 200, status, json: async () => ({ ok: status === 200, ...next?.body, meta }) }
    })
    vi.stubGlobal('fetch', fetcher)
    window.history.replaceState({}, '', `/console/confirm/${PLAN}`)
    return () => fetcher.mock.calls.filter(([address]) => address !== '/auth/session')
  }

  function refused(message: string, code = 'POLICY_DENIED') {
    const error = { code, source: 'arbora', message, retryable: false, details: { reason: 'auth_time_missing' } }
    return { status: 403, body: { error } }
  }

  it('shows what arbora says when the plan is not open', async () => {
    arbora(refused('This plan has expired.', 'PLAN_EXPIRED'))
    render(<ConsoleConfirmView />)
    expect((await screen.findByRole('alert')).textContent).toContain('This plan has expired.')
    expect(screen.queryByRole('button')).toBeNull()
  })

  // spec: OVERSTORY-API-R007
  it('sends the person to the provider first', async () => {
    const address = 'https://idp.example/authorize?max_age=0'
    const asked = arbora(
      { body: { result: { ...HELD, way: 'sign_in', signed_in: false } } },
      { body: { result: { address } } },
    )
    const leave = vi.fn()
    render(<ConsoleConfirmView leave={leave} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in and confirm' }))
    await waitFor(() => {
      expect(leave).toHaveBeenCalledWith(address)
    })
    expect(asked().map(([path]) => path)).toEqual([PATH, `${PATH}/sign-in`])
  })

  // spec: OVERSTORY-API-R007
  it('confirms by reference alone after the sign-in, never replaying the original arguments', async () => {
    const asked = arbora(
      { body: { result: { ...HELD, way: 'sign_in', signed_in: true } } },
      { body: { result: { value: {} } } },
    )
    render(<ConsoleConfirmView />)
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm this operation' }))
    expect((await screen.findByText('Operation confirmed.')).getAttribute('role')).toBe('status')
    const [path, request] = asked()[1]
    expect(path).toBe(`${PATH}/confirm`)
    expect(request?.body).toBeUndefined()
    expect(request?.headers).toMatchObject({ 'X-CSRF-Token': 'csrf' })
  })

  it('asks for a new sign-in after a refusal, and shows the sentence', async () => {
    arbora({ body: { result: { ...HELD, way: 'sign_in', signed_in: true } } }, refused('This sign-in is too old.'))
    render(<ConsoleConfirmView />)
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm this operation' }))
    expect((await screen.findByRole('alert')).textContent).toContain('This sign-in is too old.')
    expect(screen.getByRole('button', { name: 'Sign in and confirm' })).toBeTruthy()
  })
})
