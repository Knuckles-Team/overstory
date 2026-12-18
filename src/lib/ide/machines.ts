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
      return ['Choosing', 'Mounted', 'Refused'].includes(state.kind)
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
  | { kind: 'Deciding'; grant: boolean }
  | { kind: 'Trusted' }
  | { kind: 'Declined' }
  | { kind: 'Failed'; code: string }
  /** A terminal, task or port forward needs elevation. `planRef` links the existing confirm view, or is null. */
  | { kind: 'ElevationNeeded'; code: string; planRef: string | null }

export type TrustEvent =
  | { type: 'WorkspaceUntrusted' }
  | { type: 'Decide'; grant: boolean }
  | { type: 'Decided' }
  | { type: 'DecisionRefused'; code: string }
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
  ['Prompting', 'Decide', 'Deciding'],
  ['Failed', 'Decide', 'Deciding'],
  ['Deciding', 'Decided', 'Trusted'],
  ['Deciding', 'DecisionRefused', 'Failed'],
  ['Quiet', 'ElevationRefused', 'ElevationNeeded'],
  ['Trusted', 'ElevationRefused', 'ElevationNeeded'],
  ['Prompting', 'ElevationRefused', 'ElevationNeeded'],
  ['Declined', 'ElevationRefused', 'ElevationNeeded'],
  ['ElevationNeeded', 'ElevationRefused', 'ElevationNeeded'],
  ...TRUST_STATES.filter((k) => k !== 'Quiet').map((k) => [k, 'Cleared', 'Quiet'] as const),
]

/** The one transition function of the trust flow. A decline that the host accepts ends in `Declined`, a grant in `Trusted`. */
export function trustReduce(state: TrustState, event: TrustEvent): Reduced<TrustState, 'TRUST_STATE_ILLEGAL'> {
  const illegal = { ok: false, state, code: 'TRUST_STATE_ILLEGAL' } as const
  switch (event.type) {
    case 'WorkspaceUntrusted':
      return state.kind === 'Quiet' ? { ok: true, state: { kind: 'Prompting' } } : illegal
    case 'Decide':
      return state.kind === 'Prompting' || state.kind === 'Failed'
        ? { ok: true, state: { kind: 'Deciding', grant: event.grant } }
        : illegal
    case 'Decided':
      return state.kind === 'Deciding'
        ? { ok: true, state: state.grant ? { kind: 'Trusted' } : { kind: 'Declined' } }
        : illegal
    case 'DecisionRefused':
      return state.kind === 'Deciding' ? { ok: true, state: { kind: 'Failed', code: event.code } } : illegal
    case 'ElevationRefused':
      return ['Quiet', 'Prompting', 'Trusted', 'Declined', 'ElevationNeeded'].includes(state.kind)
        ? { ok: true, state: { kind: 'ElevationNeeded', code: event.code, planRef: event.planRef } }
        : illegal
    case 'Cleared':
      return state.kind === 'Quiet' ? illegal : { ok: true, state: { kind: 'Quiet' } }
  }
}
