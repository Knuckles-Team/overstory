/**
 * @file mocks/@knuckles-team/arbora-city-engine.ts
 * @description Mock for the arbora-city engine package (mountCity etc).
 */
import { vi } from 'vitest'

export function mountCity(): any {
  return {
    dispatch: vi.fn(() => true),
    getState: vi.fn(() => ({})),
    getPerf: vi.fn(() => ({ fps: 60, drawCalls: 0, frameTime: 0, heapDelta: 0 })),
    dispose: vi.fn(),
  }
}

export function createDemoSource(): any {
  return { kind: 'demo', close: vi.fn() }
}

export function createArboraSource(): any {
  return { kind: 'arbora', close: vi.fn() }
}
