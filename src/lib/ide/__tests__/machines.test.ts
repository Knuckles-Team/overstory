import { describe, expect, it } from 'vitest'
import {
  PAGE_EDGES,
  PAGE_INITIAL,
  PAGE_STATES,
  TRUST_EDGES,
  TRUST_INITIAL,
  TRUST_STATES,
  pageReduce,
  trustReduce,
  type PageEvent,
  type PageState,
  type TrustEvent,
  type TrustState,
} from '../machines'

const pageStateOf = (kind: PageState['kind']): PageState =>
  kind === 'Refused' ? { kind, code: 'X' } : ({ kind } as PageState)
const pageEventOf = (type: PageEvent['type']): PageEvent => {
  switch (type) {
    case 'ContractChecked':
      return { type, ok: true }
    case 'ListRefused':
    case 'OpenRefused':
    case 'CapabilitiesDenied':
      return { type, code: 'WORKSPACE_FORBIDDEN' }
    default:
      return { type } as PageEvent
  }
}
const trustStateOf = (kind: TrustState['kind']): TrustState => {
  switch (kind) {
    case 'Failed':
      return { kind, code: 'X' }
    case 'ElevationNeeded':
      return { kind, code: 'X', planRef: null }
    default:
      return { kind } as TrustState
  }
}
const trustEventOf = (type: TrustEvent['type']): TrustEvent => {
  switch (type) {
    case 'GrantRefused':
      return { type, code: 'WORKSPACE_FORBIDDEN' }
    case 'ElevationRefused':
      return { type, code: 'TERMINAL_ELEVATION_REQUIRED', planRef: 'plan-abcdefgh' }
    default:
      return { type } as TrustEvent
  }
}

describe('the page machine', () => {
  // spec: OVERSTORY-IDE-R001.1
  it('every_page_transition_is_taken_and_every_other_pair_is_refused', () => {
    expect(PAGE_INITIAL.kind).toBe('Checking')
    const legal = new Set(PAGE_EDGES.map(([from, event]) => `${from}/${event}`))
    for (const [from, event, to] of PAGE_EDGES) {
      const result = pageReduce(pageStateOf(from), pageEventOf(event))
      expect(result.ok, `${from} --${event}--> ${to}`).toBe(true)
      expect(result.state.kind).toBe(to)
    }
    for (const from of PAGE_STATES) {
      const state = pageStateOf(from)
      for (const event of [
        'ContractChecked',
        'SandboxEntered',
        'Listed',
        'ListRefused',
        'Chosen',
        'Opened',
        'OpenRefused',
        'CapabilitiesRead',
        'CapabilitiesDenied',
        'Left',
      ] as const) {
        if (legal.has(`${from}/${event}`)) continue
        const result = pageReduce(state, pageEventOf(event))
        expect(result, `${from} --${event}`).toEqual({ ok: false, state, code: 'PAGE_STATE_ILLEGAL' })
      }
    }
  })

  // spec: OVERSTORY-IDE-R001.3
  it('a_contract_mismatch_ends_in_Unsupported_and_mounts_nothing', () => {
    expect(pageReduce({ kind: 'Checking' }, { type: 'ContractChecked', ok: false }).state).toEqual({
      kind: 'Unsupported',
    })
    expect(pageReduce({ kind: 'Unsupported' }, { type: 'Chosen' }).ok).toBe(false)
  })

  // spec: OVERSTORY-IDE-R001.1
  it('the_state_is_data_that_survives_serialisation', () => {
    const state = pageReduce({ kind: 'Opening' }, { type: 'OpenRefused', code: 'WORKSPACE_NOT_FOUND' }).state
    expect(pageReduce(JSON.parse(JSON.stringify(state)) as PageState, { type: 'Chosen' }).state).toEqual({
      kind: 'Opening',
    })
  })
})

describe('the trust and elevation machine', () => {
  // spec: OVERSTORY-IDE-R001.4
  it('every_trust_transition_is_taken_and_every_other_pair_is_refused', () => {
    expect(TRUST_INITIAL.kind).toBe('Quiet')
    const legal = new Set(TRUST_EDGES.map(([from, event]) => `${from}/${event}`))
    for (const [from, event, to] of TRUST_EDGES) {
      const result = trustReduce(trustStateOf(from), trustEventOf(event))
      expect(result.ok, `${from} --${event}--> ${to}`).toBe(true)
      expect(result.state.kind).toBe(to)
    }
    for (const from of TRUST_STATES) {
      const state = trustStateOf(from)
      for (const event of [
        'WorkspaceUntrusted',
        'Grant',
        'Decline',
        'Granted',
        'GrantRefused',
        'ElevationRefused',
        'Cleared',
      ] as const) {
        if (legal.has(`${from}/${event}`)) continue
        expect(trustReduce(state, trustEventOf(event)), `${from} --${event}`).toEqual({
          ok: false,
          state,
          code: 'TRUST_FLOW_STATE_ILLEGAL',
        })
      }
    }
  })

  // spec: OVERSTORY-IDE-R001.4
  it('a_grant_ends_Trusted_a_decline_sends_nothing_and_a_refusal_keeps_its_code_and_plan', () => {
    const granting = trustReduce({ kind: 'Prompting' }, { type: 'Grant' }).state
    expect(granting).toEqual({ kind: 'Deciding' })
    expect(trustReduce(granting, { type: 'Granted' }).state).toEqual({ kind: 'Trusted' })
    expect(trustReduce(granting, { type: 'GrantRefused', code: 'WORKSPACE_FORBIDDEN' }).state).toEqual({
      kind: 'Failed',
      code: 'WORKSPACE_FORBIDDEN',
    })
    // A decline goes straight to Declined: there is no in-flight state, so no request exists to send.
    expect(trustReduce({ kind: 'Prompting' }, { type: 'Decline' }).state).toEqual({ kind: 'Declined' })
    expect(
      trustReduce(
        { kind: 'Trusted' },
        { type: 'ElevationRefused', code: 'STEP_UP_REQUIRED', planRef: 'plan-abcdefgh' },
      ).state,
    ).toEqual({
      kind: 'ElevationNeeded',
      code: 'STEP_UP_REQUIRED',
      planRef: 'plan-abcdefgh',
    })
  })
})

describe('the refusal codes', () => {
  // spec: OVERSTORY-IDE-R001.1
  it('the_illegal_transition_codes_are_the_registered_ones', () => {
    expect(pageReduce({ kind: 'Checking' }, { type: 'Opened' })).toMatchObject({
      ok: false,
      code: 'PAGE_STATE_ILLEGAL',
    })
    expect(trustReduce({ kind: 'Quiet' }, { type: 'Granted' })).toMatchObject({
      ok: false,
      code: 'TRUST_FLOW_STATE_ILLEGAL',
    })
  })
})
