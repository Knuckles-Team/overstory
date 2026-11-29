/**
 * Mock for @knuckles-team/arbora-city/source (source factories).
 */

const _sourceState = {
  arboraCalls: 0,
  demoCalls: 0,
}

console.log('[ARBORA-CITY SOURCE MOCK] module loaded!')

export function createArboraSource(_transport?: unknown) {
  _sourceState.arboraCalls++
  console.log('[ARBORA-CITY SOURCE MOCK] createArboraSource called!')
  return {
    kind: 'arbora',
    capabilities: { events: true, presence: true, control: true },
    close: () => {},
  }
}

export function createDemoSource(_opts?: { provenance?: string }) {
  _sourceState.demoCalls++
  console.log('[ARBORA-CITY SOURCE MOCK] createDemoSource called!')
  return {
    kind: 'demo',
    capabilities: { events: true, presence: false, control: false },
    close: () => {},
  }
}

// Expose state for test assertions
export const getSourceState = () => _sourceState
