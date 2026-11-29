/**
 * @file source.ts
 * @description Minimal source factories for the city engine.
 *
 * In the real runtime these come from the arbora-city npm package.
 * Locally we provide minimal stubs so the component can mount.
 */

export interface CitySource {
  kind: string
  capabilities: { events: boolean; presence: boolean; control: boolean }
  close(): void
}

export function createArboraSource(): CitySource {
  return {
    kind: 'arbora',
    capabilities: { events: true, presence: true, control: true },
    close() {},
  }
}

export function createDemoSource(): CitySource {
  return {
    kind: 'demo',
    capabilities: { events: true, presence: false, control: false },
    close() {},
  }
}
