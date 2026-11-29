/**
 * @file webmcp.test.ts
 * @description The City's WebMCP operator surface (OVERSTORY-CITY-R034,
 * constitution R-IV): every operator-facing city capability is a namespaced
 * tool with a bounded output schema, each dispatches through the same
 * action seam the UI consumes, strict validation rejects out-of-bounds
 * inputs, a refused layout edit resolves with its operator-facing reason,
 * and the read context is the live page state.
 */
// spec: OVERSTORY-CITY-R034, OVERSTORY-CITY-R042
import { describe, expect, it, vi } from 'vitest'
import { buildCityTools } from '../webmcp'

interface CityToolController {
  dispatch(...args: unknown[]): Promise<unknown>
  getState(): unknown
  readContext(): CityToolContext
  npcDialogue(...args: unknown[]): Promise<unknown>
  npcNearby(...args: unknown[]): Promise<unknown>
}

interface CityToolContext {
  mode: string
  activity: string
  speed: number
  view: string
  clock: number
  day: number
  selection: unknown
  characters: unknown[]
  buildings: unknown[]
  recentEvents: unknown[]
}

const signal = new AbortController().signal

const context: CityToolContext = {
  mode: 'SIMULATED',
  activity: 'quiet',
  speed: 1,
  view: '3d',
  clock: 3600,
  day: 1,
  selection: null,
  characters: [{ id: 'agent-01', kind: 'ai', role: 'operations', state: 'walking', context: 42 }],
  buildings: [
    {
      id: 'arbora',
      name: 'Arbora Core',
      category: 'core',
      online: true,
      packStatus: 'served',
      toolCount: 12,
    },
  ],
  recentEvents: [{ type: 'boot', detail: 'the city woke', provenance: 'simulated' }],
}

function controller(): CityToolController {
  const layoutEditResult = { ok: true } as { ok: boolean; reason?: string }
  const dispatch = vi.fn().mockImplementation(async (action) => {
    if (action.type === 'layout-edit') return layoutEditResult
    return undefined
  })
  const getState = vi.fn().mockReturnValue({
    mode: 'SIMULATED',
    activity: 'quiet',
    speed: 1,
    view: '3d',
    clock: 3600,
    day: 1,
    selection: null,
    characters: [{ id: 'agent-01', kind: 'ai', role: 'operations', state: 'walking', context: 42 }],
    buildings: [
      { id: 'arbora', name: 'Arbora Core', category: 'core', online: true, packStatus: 'served', toolCount: 12 },
    ],
    recentEvents: [{ type: 'boot', detail: 'the city woke', provenance: 'simulated' }],
  })
  const npcDialogue = vi.fn(async () => ({
    npcId: 'npc-1',
    npcName: 'Test NPC',
    role: 'merchant',
    district: 'market',
    response: 'Hello there!',
    emotion: 'neutral' as const,
    gesture: 'nod' as const,
    duration: 5,
  }))
  const npcNearby = vi.fn(() => [])
  const readContext = () => context
  return { dispatch, getState, readContext, npcDialogue, npcNearby }
}

const tool = (control: CityToolController, name: string) => {
  const found = buildCityTools(control).find((t) => t.name === name)
  expect(found, `the city surface must expose ${name}`).toBeDefined()
  return found as NonNullable<typeof found>
}

describe('city_webmcp_surface', () => {
  it('exposes the full operator surface as namespaced tools with output schemas', () => {
    const tools = buildCityTools(controller())
    expect(tools.map((t) => t.name)).toEqual([
      'overstory.apps.city.set-view',
      'overstory.apps.city.focus',
      'overstory.apps.city.overview',
      'overstory.apps.city.select',
      'overstory.apps.city.clear-selection',
      'overstory.apps.city.start-tour',
      'overstory.apps.city.set-speed',
      'overstory.apps.city.set-activity-mode',
      'overstory.apps.city.scrub',
      'overstory.apps.city.audio',
      'overstory.apps.city.dispatch',
      'overstory.apps.city.onboard',
      'overstory.apps.city.layout-edit',
      'overstory.apps.city.npc-dialogue',
      'overstory.apps.city.npc-nearby',
      'overstory.apps.city.get-context',
      'overstory.apps.city.perf',
    ])
    for (const t of tools) {
      expect(t.capability?.outputSchema, `${t.name} must carry a capability output schema`).toBeTruthy()
    }
  })

  it('dispatches every mutation through the same action seam as the UI', async () => {
    const control = controller()
    await expect(tool(control, 'overstory.apps.city.dispatch').execute({}, { signal })).resolves.toEqual({
      updated: true,
    })
    expect(control.dispatch).toHaveBeenCalledTimes(1)
    expect(control.dispatch).toHaveBeenCalledWith({ type: 'dispatch' })
    await expect(
      tool(control, 'overstory.apps.city.onboard').execute({ connectorId: 'alpha-mcp' }, { signal }),
    ).resolves.toEqual({ updated: true })
    expect(control.dispatch).toHaveBeenLastCalledWith({ type: 'onboard', connectorId: 'alpha-mcp' })
    await expect(tool(control, 'overstory.apps.city.set-view').execute({ view: '2d' }, { signal })).resolves.toEqual({
      updated: true,
    })
    expect(control.dispatch).toHaveBeenLastCalledWith({ type: 'set-view', view: '2d' })
    await expect(tool(control, 'overstory.apps.city.set-speed').execute({ speed: 4 }, { signal })).resolves.toEqual({
      updated: true,
    })
    expect(control.dispatch).toHaveBeenLastCalledWith({ type: 'set-speed', speed: 4 })
    await expect(
      tool(control, 'overstory.apps.city.set-activity-mode').execute({ mode: 'demo' }, { signal }),
    ).resolves.toEqual({ updated: true })
    expect(control.dispatch).toHaveBeenLastCalledWith({ type: 'set-activity-mode', mode: 'demo' })
    await expect(tool(control, 'overstory.apps.city.audio').execute({ enabled: true }, { signal })).resolves.toEqual({
      updated: true,
    })
    expect(control.dispatch).toHaveBeenLastCalledWith({ type: 'audio', enabled: true })
    await expect(tool(control, 'overstory.apps.city.scrub').execute({ offsetS: 120 }, { signal })).resolves.toEqual({
      updated: true,
    })
    expect(control.dispatch).toHaveBeenLastCalledWith({ type: 'scrub', offsetS: 120 })
    await expect(tool(control, 'overstory.apps.city.focus').execute({ x: 10, z: -4 }, { signal })).resolves.toEqual({
      updated: true,
    })
    expect(control.dispatch).toHaveBeenLastCalledWith({ type: 'focus', x: 10, z: -4 })
    await expect(tool(control, 'overstory.apps.city.overview').execute({}, { signal })).resolves.toEqual({
      updated: true,
    })
    expect(control.dispatch).toHaveBeenLastCalledWith({ type: 'overview' })
    await expect(
      tool(control, 'overstory.apps.city.select').execute({ kind: 'building', id: 'arbora' }, { signal }),
    ).resolves.toEqual({ updated: true })
    expect(control.dispatch).toHaveBeenLastCalledWith({ type: 'select', kind: 'building', id: 'arbora' })
    await expect(tool(control, 'overstory.apps.city.clear-selection').execute({}, { signal })).resolves.toEqual({
      updated: true,
    })
    expect(control.dispatch).toHaveBeenLastCalledWith({ type: 'clear-selection' })
    await expect(tool(control, 'overstory.apps.city.start-tour').execute({}, { signal })).resolves.toEqual({
      updated: true,
    })
    expect(control.dispatch).toHaveBeenLastCalledWith({ type: 'start-tour' })
  })

  it('submits layout edits through the seam with their exact edit object', async () => {
    const control = controller()
    const edit = { kind: 'move-building', buildingId: 'alpha-mcp', plot: 3 } as const
    await expect(tool(control, 'overstory.apps.city.layout-edit').execute(edit, { signal })).resolves.toEqual({
      ok: true,
    })
    expect(control.dispatch).toHaveBeenCalledWith({ type: 'layout-edit', ...edit })
  })

  it('reports a refused layout edit as a result, not an error', async () => {
    const control = controller()
    control.dispatch.mockImplementation(async (action) => {
      if (action.type === 'layout-edit') return { ok: false, reason: 'plot-occupied' }
      return undefined
    })
    await expect(
      tool(control, 'overstory.apps.city.layout-edit').execute(
        { kind: 'move-building', buildingId: 'alpha-mcp', plot: 7 },
        { signal },
      ),
    ).resolves.toEqual({ ok: false, reason: 'plot-occupied' })
  })

  it('rejects out-of-bounds inputs without dispatching', async () => {
    const control = controller()
    await expect(tool(control, 'overstory.apps.city.set-speed').execute({ speed: 3 }, { signal })).rejects.toThrow()
    await expect(tool(control, 'overstory.apps.city.set-view').execute({ view: '4d' }, { signal })).rejects.toThrow()
    await expect(
      tool(control, 'overstory.apps.city.onboard').execute({ connectorId: 'x'.repeat(201) }, { signal }),
    ).rejects.toThrow()
    await expect(
      tool(control, 'overstory.apps.city.layout-edit').execute(
        { kind: 'move-building', buildingId: 'alpha-mcp', plot: -1 },
        { signal },
      ),
    ).rejects.toThrow()
    await expect(
      tool(control, 'overstory.apps.city.layout-edit').execute({ kind: 'explode-the-city' }, { signal }),
    ).rejects.toThrow()
    // Invalid inputs are rejected by validation before dispatch is called
    expect(control.dispatch).not.toHaveBeenCalled()
  })

  it('classifies the read as a read and the rest as confirmed local mutations', () => {
    const classes = Object.fromEntries(
      buildCityTools(controller()).map((t) => [t.name.split('.').at(-1), t.capability?.mutationClass]),
    )
    expect(classes).toEqual({
      'get-context': 'read',
      'set-view': 'local-ui-mutation',
      audio: 'local-ui-mutation',
      focus: 'local-ui-mutation',
      overview: 'local-ui-mutation',
      select: 'local-ui-mutation',
      'clear-selection': 'local-ui-mutation',
      'start-tour': 'local-ui-mutation',
      'set-speed': 'local-ui-mutation',
      'set-activity-mode': 'local-ui-mutation',
      scrub: 'local-ui-mutation',
      dispatch: 'local-ui-mutation',
      onboard: 'local-ui-mutation',
      'layout-edit': 'local-ui-mutation',
      'npc-dialogue': 'local-ui-mutation',
      'npc-nearby': 'read',
      perf: 'read',
    })
  })

  it('reads the live page context through the controller', async () => {
    const control = controller()
    await expect(tool(control, 'overstory.apps.city.get-context').execute({}, { signal })).resolves.toEqual({
      mode: 'SIMULATED',
      activity: 'quiet',
      speed: 1,
      view: '3d',
      clock: 3600,
      day: 1,
      selection: null,
      characters: [{ id: 'agent-01', kind: 'ai', role: 'operations', state: 'walking', context: 42 }],
      buildings: [
        { id: 'arbora', name: 'Arbora Core', category: 'core', online: true, packStatus: 'served', toolCount: 12 },
      ],
      recentEvents: [{ type: 'boot', detail: 'the city woke', provenance: 'simulated' }],
    })
  })
})
