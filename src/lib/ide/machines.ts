// spec: OVERSTORY-IDE-R001.1
// spec: OVERSTORY-IDE-R001.4
/**
 * The two lifecycles the page owns, each an explicit state machine: a closed set of states as a discriminated union,
 * guarded events, typed refusals, serialisable state and one reducer. The workspace connection (connecting, open,
 * resuming, closed) is owned by the package channel machine, which the editor source runs; the page reuses it and
 * keeps no second copy.
 */

export interface MachineRefusal<Code extends string> {
  ok: false
  code: Code
}
export type Reduced<S, Code extends string> = { ok: true; state: S } | ({ state: S } & MachineRefusal<Code>)

// ---------------------------------------------------------------- page host lifecycle

export type PageState =
  | { kind: 'Checking' }
  | { kind: 'Unsupported' }
  | { kind: 'Listing' }
  | { kind: 'Choosing' }
  | { kind: 'Opening' }
  | { kind: 'Reading' }
  | { kind: 'Mounted' }
  | { kind: 'Refused'; code: string }
  | { kind: 'Disposed' }

export type PageEvent =
  | { type: 'ContractChecked'; ok: boolean }
  | { type: 'SandboxEntered' }
  | { type: 'Listed' }
  | { type: 'ListRefused'; code: string }
  | { type: 'Chosen' }
  | { type: 'Opened' }
  | { type: 'OpenRefused'; code: string }
  | { type: 'CapabilitiesRead' }
  | { type: 'CapabilitiesDenied'; code: string }
  | { type: 'Left' }

export const PAGE_INITIAL: PageState = { kind: 'Checking' }
export const PAGE_STATES = [
  'Checking',
  'Unsupported',
  'Listing',
  'Choosing',
  'Opening',
  'Reading',
  'Mounted',
  'Refused',
  'Disposed',
] as const

/** Every legal edge, `[from, event, to]`. Leaving is legal from every state except `Disposed`. */
export const PAGE_EDGES: readonly (readonly [PageState['kind'], PageEvent['type'], PageState['kind']])[] = [
  ['Checking', 'ContractChecked', 'Listing'],
  ['Checking', 'SandboxEntered', 'Mounted'],
  ['Listing', 'Listed', 'Choosing'],
  ['Listing', 'ListRefused', 'Refused'],
  ['Choosing', 'Chosen', 'Opening'],
  ['Opening', 'Opened', 'Reading'],
  ['Opening', 'OpenRefused', 'Refused'],
  ['Reading', 'CapabilitiesRead', 'Mounted'],
  ['Reading', 'CapabilitiesDenied', 'Refused'],
  ['Opening', 'Chosen', 'Opening'],
  ['Reading', 'Chosen', 'Opening'],
  ['Mounted', 'Chosen', 'Opening'],
  ['Refused', 'Chosen', 'Opening'],
  ...PAGE_STATES.filter((k) => k !== 'Disposed').map((k) => [k, 'Left', 'Disposed'] as const),
]

/** The one transition function of the page. An illegal pair keeps the state and refuses `PAGE_STATE_ILLEGAL`. */
export function pageReduce(state: PageState, event: PageEvent): Reduced<PageState, 'PAGE_STATE_ILLEGAL'> {
  const illegal = { ok: false, state, code: 'PAGE_STATE_ILLEGAL' } as const
  switch (event.type) {
    case 'ContractChecked':
      if (state.kind !== 'Checking') return illegal
      return { ok: true, state: event.ok ? { kind: 'Listing' } : { kind: 'Unsupported' } }
    case 'SandboxEntered':
      return state.kind === 'Checking' ? { ok: true, state: { kind: 'Mounted' } } : illegal
    case 'Listed':
      return state.kind === 'Listing' ? { ok: true, state: { kind: 'Choosing' } } : illegal
    case 'ListRefused':
      return state.kind === 'Listing' ? { ok: true, state: { kind: 'Refused', code: event.code } } : illegal
    case 'Chosen':
      return ['Choosing', 'Opening', 'Reading', 'Mounted', 'Refused'].includes(state.kind)
        ? { ok: true, state: { kind: 'Opening' } }
        : illegal
    case 'Opened':
      return state.kind === 'Opening' ? { ok: true, state: { kind: 'Reading' } } : illegal
    case 'OpenRefused':
      return state.kind === 'Opening' ? { ok: true, state: { kind: 'Refused', code: event.code } } : illegal
    case 'CapabilitiesRead':
      return state.kind === 'Reading' ? { ok: true, state: { kind: 'Mounted' } } : illegal
    case 'CapabilitiesDenied':
      return state.kind === 'Reading' ? { ok: true, state: { kind: 'Refused', code: event.code } } : illegal
    case 'Left':
      return state.kind === 'Disposed' ? illegal : { ok: true, state: { kind: 'Disposed' } }
  }
}

// ---------------------------------------------------------------- trust and elevation request flow

export type TrustState =
  | { kind: 'Quiet' }
  | { kind: 'Prompting' }
  /** A grant is in flight. A decline sends nothing, so there is no deciding state for it. */
  | { kind: 'Deciding' }
  | { kind: 'Trusted' }
  | { kind: 'Declined' }
  | { kind: 'Failed'; code: string }
  /** A terminal, task or port forward needs elevation. `planRef` names the plan to confirm, or is null. */
  | { kind: 'ElevationNeeded'; code: string; planRef: string | null }

export type TrustEvent =
  | { type: 'WorkspaceUntrusted' }
  | { type: 'Grant' }
  /** The operator keeps the workspace untrusted: nothing is sent, the workspace stays Untrusted. */
  | { type: 'Decline' }
  | { type: 'Granted' }
  | { type: 'GrantRefused'; code: string }
  | { type: 'ElevationRefused'; code: string; planRef: string | null }
  | { type: 'Cleared' }

export const TRUST_INITIAL: TrustState = { kind: 'Quiet' }
export const TRUST_STATES = [
  'Quiet',
  'Prompting',
  'Deciding',
  'Trusted',
  'Declined',
  'Failed',
  'ElevationNeeded',
] as const

export const TRUST_EDGES: readonly (readonly [TrustState['kind'], TrustEvent['type'], TrustState['kind']])[] = [
  ['Quiet', 'WorkspaceUntrusted', 'Prompting'],
  ['Prompting', 'Grant', 'Deciding'],
  ['Failed', 'Grant', 'Deciding'],
  ['Declined', 'Grant', 'Deciding'],
  ['ElevationNeeded', 'Grant', 'Deciding'],
  ['Prompting', 'Decline', 'Declined'],
  ['Failed', 'Decline', 'Declined'],
  ['ElevationNeeded', 'Decline', 'Declined'],
  ['Deciding', 'Granted', 'Trusted'],
  ['Deciding', 'GrantRefused', 'Failed'],
  // An elevation refusal is legal from every state: the operator always learns that approval is needed.
  ...TRUST_STATES.map((k) => [k, 'ElevationRefused', 'ElevationNeeded'] as const),
  ...TRUST_STATES.filter((k) => k !== 'Quiet').map((k) => [k, 'Cleared', 'Quiet'] as const),
]

/** The one transition function of the trust flow. An illegal pair keeps the state and refuses `TRUST_FLOW_STATE_ILLEGAL`. */
export function trustReduce(state: TrustState, event: TrustEvent): Reduced<TrustState, 'TRUST_FLOW_STATE_ILLEGAL'> {
  const illegal = { ok: false, state, code: 'TRUST_FLOW_STATE_ILLEGAL' } as const
  switch (event.type) {
    case 'WorkspaceUntrusted':
      return state.kind === 'Quiet' ? { ok: true, state: { kind: 'Prompting' } } : illegal
    case 'Grant':
      return ['Prompting', 'Failed', 'Declined', 'ElevationNeeded'].includes(state.kind)
        ? { ok: true, state: { kind: 'Deciding' } }
        : illegal
    case 'Decline':
      return ['Prompting', 'Failed', 'ElevationNeeded'].includes(state.kind)
        ? { ok: true, state: { kind: 'Declined' } }
        : illegal
    case 'Granted':
      return state.kind === 'Deciding' ? { ok: true, state: { kind: 'Trusted' } } : illegal
    case 'GrantRefused':
      return state.kind === 'Deciding' ? { ok: true, state: { kind: 'Failed', code: event.code } } : illegal
    case 'ElevationRefused':
      return { ok: true, state: { kind: 'ElevationNeeded', code: event.code, planRef: event.planRef } }
    case 'Cleared':
      return state.kind === 'Quiet' ? illegal : { ok: true, state: { kind: 'Quiet' } }
  }
}
