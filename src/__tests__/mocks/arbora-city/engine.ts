/**
 * Mock for @knuckles-team/arbora-city/engine (city engine).
 * Used by CityPage component tests to avoid loading Three.js / heavy sim.
 */

const _engineState = {
  loaded: false,
  mountCalls: [] as Array<{ container: HTMLElement; opts?: Record<string, unknown> }>,
}

console.log('[ARBORA-CITY ENGINE MOCK] module loaded!')

export interface CityMountOptions {
  source?: { kind: string; capabilities?: Record<string, unknown>; close(): void }
  kitBaseUrl?: string
  quality?: string
  reducedMotion?: boolean
}

export function mountCity(_container: HTMLElement, _opts?: CityMountOptions) {
  _engineState.mountCalls.push({ container: _container, opts: _opts })
  console.log('[ARBORA-CITY ENGINE MOCK] mountCity called!')
  _engineState.loaded = true
  return {
    dispatch: () => true,
    getState: () => ({}),
    getPerf: () => ({ fps: 60, drawCalls: 0, frameTime: 0, heapDelta: 0 }),
    dispose: () => {},
  }
}

// Expose the state for test assertions
export const getEngineState = () => _engineState
