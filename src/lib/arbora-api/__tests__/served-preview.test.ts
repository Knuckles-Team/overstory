import { describe, expect, it } from 'vitest'
import { ArboraApiError } from '../invoke'
import { classifyServedError } from '../served'

describe('the served pending reply carries the plan preview', () => {
  // spec: OVERSTORY-IDE-R001.1
  it('a_confirmation_reply_keeps_the_summary_and_expiry_and_a_malformed_one_drops_them', () => {
    const details = {
      plan_ref: 'plan-abcdefgh',
      console_url: '/console/confirm/plan-abcdefgh',
      summary: 'Delete src/a.ts',
      expires_at: '2030-01-01T00:00:00Z',
    }
    expect(classifyServedError(new ArboraApiError('CONFIRMATION_REQUIRED', 409, false, details))).toEqual({
      kind: 'pending',
      code: 'CONFIRMATION_REQUIRED',
      planRef: 'plan-abcdefgh',
      consoleUrl: '/console/confirm/plan-abcdefgh',
      summary: 'Delete src/a.ts',
      expiresAt: '2030-01-01T00:00:00Z',
    })
    const bad = classifyServedError(
      new ArboraApiError('CONFIRMATION_REQUIRED', 409, false, {
        ...details,
        plan_ref: 'x',
        summary: 5,
        expires_at: {},
      }),
    )
    expect(bad).toMatchObject({ planRef: null, consoleUrl: null, summary: null, expiresAt: null })
  })
})
