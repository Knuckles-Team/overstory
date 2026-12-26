/**
 * @file webmcp.test.ts
 * @description The city's WebMCP surface over the engine handle
 * (OVERSTORY-CITYHOST-R005): the tool names equal the stated set, each action
 * tool makes one `dispatch` call with a `CityAction`, the two reads call
 * `getState` and `getPerf`, and every tool refuses input outside its schema.
 */
// spec: OVERSTORY-CITYHOST-R005
import { describe, expect, it, vi } from 'vitest'
import type { CityAction, CityHandle, CitySnapshot, PerfSample } from '@knuckles-team/arbora-city/engine'
import { buildCityTools } from '../webmcp'

const signal = new AbortController().signal

/** The engine's scene forms are bulk context the tool never reports, so the fixture leaves them out. */
const snapshot: Omit<CitySnapshot, 'forms'> = {
  status: 'ready',
  source: 'arbora',
  view: '3d',
  speed: 1.5,
  activity: 'quiet',
  cameraMode: 'overview',
  clock: 32_400.75,
  day: 1,
  selection: null,
  quality: 'auto',
  seed: 42,
  reducedMotion: false,
  scenario: null,
  characters: [],
  buildings: [],
  recentEvents: [],
  scenarioState: null,
  tick: 7,
  burningBuildingIds: [],
  weather: { state: 'Clear', from: 'Clear', alpha: 1 },
  badge: null,
}

const perf: PerfSample = {
  view: '3d',
  tier: 'high',
  drawCalls: 120,
  triangles: 90_000,
  geometries: 40,
  textures: 12,
  programs: 8,
  avgFps: 118.5,
  floorFps: 61,
  slowFrames: 2,
  fpsP50: 118,
  fpsP1: 72,
  frameMs: 8.4,
  jsHeapMiB: 210,
  chunks: 16,
  physicsTickMs: 0.8,
  crowdTickMs: 0.4,
  crowdAgents: 60,
  wasmMemoryMiB: 32,
  engineRefusals: [],
  snapshotTransport: 'transfer',
  backend: 'webgl2',
  animationMs: 0.6,
  skinnedVisible: 24,
}

function fakeHandle() {
  const dispatched: CityAction[] = []
  const handle = {
    dispatch: vi.fn((action: CityAction) => dispatched.push(action)),
    getState: vi.fn(() => snapshot),
    getPerf: vi.fn(() => perf),
  } as unknown as CityHandle
  return { handle, dispatched }
}

const ACTIONS: Record<string, [Record<string, unknown>, CityAction]> = {
  'set-view': [{ view: '2d' }, { type: 'setView', view: '2d' }],
  focus: [
    { x: 10, z: -4 },
    { type: 'focus', x: 10, z: -4 },
  ],
  overview: [{}, { type: 'overview' }],
  select: [
    { kind: 'building', id: 'arbora' },
    { type: 'setSelected', hit: { kind: 'building', id: 'arbora' } },
  ],
  'clear-selection': [{}, { type: 'setSelected', hit: null }],
  'start-tour': [{}, { type: 'startTour' }],
  'set-speed': [{ speedPercent: 125 }, { type: 'speed', value: 1.25 }],
  'set-activity-mode': [{ mode: 'demo' }, { type: 'setActivity', mode: 'demo' }],
  scrub: [{ offsetS: 300 }, { type: 'scrub', offsetS: 300 }],
  audio: [{ enabled: true }, { type: 'setAudio', on: true }],
  dispatch: [{}, { type: 'dispatch' }],
  onboard: [{ connectorId: 'jellyfin' }, { type: 'onboard', connectorId: 'jellyfin' }],
  'layout-edit': [
    { kind: 'district-style', domain: 'media', archetype: 'studio' },
    { type: 'layoutEdit', edit: { kind: 'district-style', domain: 'media', archetype: 'studio' } },
  ],
  'enter-building': [{ buildingId: 'arbora' }, { type: 'enterBuilding', buildingId: 'arbora' }],
  'exit-interior': [{}, { type: 'exitInterior' }],
  'toggle-first-person': [{}, { type: 'toggleFirstPerson' }],
  'confirm-edit': [{ planRef: 'plan-1' }, { type: 'confirm', planRef: 'plan-1' }],
}

describe('the city WebMCP tools (R005)', () => {
  it('every_tool_dispatches_through_the_handle', async () => {
    const { handle, dispatched } = fakeHandle()
    const tools = buildCityTools(handle)
    const byName = new Map(tools.map((tool) => [tool.name.replace(/^.*\.city\./, ''), tool]))
    expect(tools.every((tool) => tool.name.startsWith('overstory.apps.city.'))).toBe(true)
    expect([...byName.keys()].sort()).toEqual(['get-context', 'perf', ...Object.keys(ACTIONS)].sort())

    for (const [name, [input, expected]] of Object.entries(ACTIONS)) {
      const before = dispatched.length
      await expect(byName.get(name)!.execute(input, { signal })).resolves.toEqual({ updated: true })
      expect(dispatched.length - before, name).toBe(1)
      expect(dispatched.at(-1), name).toEqual(expected)
      await expect(byName.get(name)!.execute({ ...input, extra: 1 }, { signal }), name).rejects.toThrow()
    }

    // The bulk context of the engine snapshot stays out of the WebMCP output budget.
    await expect(byName.get('get-context')!.execute({}, { signal })).resolves.toEqual({
      status: 'ready',
      source: 'arbora',
      view: '3d',
      speedPercent: 150,
      activity: 'quiet',
      cameraMode: 'overview',
      clock: 32_400,
      day: 1,
      selection: null,
      quality: 'auto',
      seed: 42,
      reducedMotion: false,
      scenario: null,
    })
    await expect(byName.get('perf')!.execute({}, { signal })).resolves.toEqual({
      view: '3d',
      tier: 'high',
      drawCalls: 120,
      triangles: 90_000,
      geometries: 40,
      textures: 12,
      programs: 8,
      avgFps: 119,
      floorFps: 61,
      slowFrames: 2,
    })
    expect(handle.getState).toHaveBeenCalledTimes(1)
    expect(handle.getPerf).toHaveBeenCalledTimes(1)
    expect(dispatched).toHaveLength(Object.keys(ACTIONS).length)

    await expect(byName.get('set-speed')!.execute({ speedPercent: 300 }, { signal })).rejects.toThrow()
    await expect(byName.get('focus')!.execute({ x: 1.5, z: 0 }, { signal })).rejects.toThrow()
    await expect(
      byName
        .get('layout-edit')!
        .execute({ kind: 'move-building', buildingId: 'a', plot: 1, rotation: 45 }, { signal }),
    ).rejects.toThrow()
    for (const tool of tools) {
      const schema = tool.inputSchema as { anyOf?: object[] }
      for (const branch of schema.anyOf ?? [schema]) {
        expect(branch, tool.name).toMatchObject({ additionalProperties: false })
      }
    }
  })
})
