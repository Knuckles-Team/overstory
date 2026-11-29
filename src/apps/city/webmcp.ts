/**
 * @file webmcp.ts
 * @description The City app's WebMCP browser tools (OVERSTORY-CITYHOST-R005).
 *
 * Every operator-facing city capability stays a WebMCP tool with its current
 * `overstory.city.*` name, strict input and output schemas and the WebMCP
 * output budget. Each action tool calls `handle.dispatch(action)` with one
 * `CityAction`, and each read tool reads `handle.getState()`.
 *
 * One added read tool, `overstory.city.perf`, returns `handle.getPerf()`,
 * including `snapshotTransport`.
 *
 * The module imports types from `@knuckles-team/arbora-city/engine` only
 * and nothing from `src/apps/city/core/`.
 */
// spec: OVERSTORY-CITYHOST-R005
import { z } from 'zod'
import { appToolName } from '@/lib/apps/contract'
import { makeTool } from '@/lib/webmcp/tools'
import type { WebMcpToolDefinition } from '@/lib/webmcp/types'
import type { CityHandle } from './handleContext'
import type { CityAction } from './handleContext'

const APP = 'city'
const SOURCE = 'overstory:src/apps/city/webmcp.ts'

// ---- Schemas -----------------------------------------------------------------

const Empty = z.object({}).strict()
const Updated = z.object({ updated: z.literal(true) }).strict()

// ---- The tool set --------------------------------------------------------------

/** Build WebMCP tools from a `CityHandle`. */
export function buildCityTools(handle: CityHandle): readonly WebMcpToolDefinition[] {
  const tools: WebMcpToolDefinition[] = []

  // ---- Action tools: each calls handle.dispatch(action) ---------------------

  // set-view
  const ViewInput = z.object({ view: z.enum(['3d', '2d']) }).strict()
  tools.push(
    makeTool({
      name: appToolName(APP, 'set-view'),
      title: 'set view',
      description: "Swap the city's view between the 3D scene and the 2D schematic (the accessible non-canvas view).",
      inputSchema: ViewInput,
      outputSchema: Updated,
      jsonSchema: z.toJSONSchema(ViewInput),
      execute: async ({ view }) => {
        const result = await handle.dispatch({ type: 'set-view', view })
        return { updated: true }
      },
    }),
  )

  // focus
  const FocusInput = z.object({ x: z.number().min(-500).max(500), z: z.number().min(-500).max(500) }).strict()
  tools.push(
    makeTool({
      name: appToolName(APP, 'focus'),
      title: 'focus',
      description: 'Ease the city view toward one ground point (x, z).',
      inputSchema: FocusInput,
      outputSchema: Updated,
      jsonSchema: z.toJSONSchema(FocusInput),
      execute: async ({ x, z: zPos }) => {
        await handle.dispatch({ type: 'focus', x, z: zPos })
        return { updated: true }
      },
    }),
  )

  // overview
  tools.push(
    makeTool({
      name: appToolName(APP, 'overview'),
      title: 'overview',
      description: 'Ease the city view back to the city overview.',
      inputSchema: Empty,
      outputSchema: Updated,
      jsonSchema: z.toJSONSchema(Empty),
      execute: async () => {
        await handle.dispatch({ type: 'overview' })
        return { updated: true }
      },
    }),
  )

  // select
  const SelectInput = z
    .object({ kind: z.enum(['character', 'building']), id: z.string().min(1).max(200) })
    .strict()
  tools.push(
    makeTool({
      name: appToolName(APP, 'select'),
      title: 'select',
      description: 'Select one character or building (the inspector opens on it).',
      inputSchema: SelectInput,
      outputSchema: Updated,
      jsonSchema: z.toJSONSchema(SelectInput),
      execute: async ({ kind, id }) => {
        await handle.dispatch({ type: 'select', kind, id })
        return { updated: true }
      },
    }),
  )

  // clear-selection
  tools.push(
    makeTool({
      name: appToolName(APP, 'clear-selection'),
      title: 'clear selection',
      description: 'Clear the current selection.',
      inputSchema: Empty,
      outputSchema: Updated,
      jsonSchema: z.toJSONSchema(Empty),
      execute: async () => {
        await handle.dispatch({ type: 'clear-selection' })
        return { updated: true }
      },
    }),
  )

  // start-tour
  tools.push(
    makeTool({
      name: appToolName(APP, 'start-tour'),
      title: 'start tour',
      description: 'Re-open the first-visit tour (landmarks, a district, the legend, the controls).',
      inputSchema: Empty,
      outputSchema: Updated,
      jsonSchema: z.toJSONSchema(Empty),
      execute: async () => {
        await handle.dispatch({ type: 'start-tour' })
        return { updated: true }
      },
    }),
  )

  // speed
  const Speed = z.union([
    z.literal(0),
    z.literal(0.5),
    z.literal(1),
    z.literal(1.25),
    z.literal(1.5),
    z.literal(2),
    z.literal(4),
    z.literal(8),
    z.literal(20),
  ])
  const SpeedInput = z.object({ speed: Speed }).strict()
  tools.push(
    makeTool({
      name: appToolName(APP, 'set-speed'),
      title: 'set speed',
      description: 'Set the simulation speed: 0 (paused), 0.5, 1, 1.25, 1.5, 2, 4, 8 or 20 times.',
      inputSchema: SpeedInput,
      outputSchema: Updated,
      jsonSchema: z.toJSONSchema(SpeedInput),
      execute: async ({ speed }) => {
        await handle.dispatch({ type: 'set-speed', speed })
        return { updated: true }
      },
    }),
  )

  // activity mode
  const ActivityInput = z.object({ mode: z.enum(['quiet', 'demo']) }).strict()
  tools.push(
    makeTool({
      name: appToolName(APP, 'set-activity-mode'),
      title: 'set activity mode',
      description:
        'Switch the activity mode: quiet (motion proportional to real activity, the default) or demo (continuous behaviour, labelled).',
      inputSchema: ActivityInput,
      outputSchema: Updated,
      jsonSchema: z.toJSONSchema(ActivityInput),
      execute: async ({ mode }) => {
        await handle.dispatch({ type: 'set-activity-mode', mode })
        return { updated: true }
      },
    }),
  )

  // scrub
  const ScrubInput = z.object({ offsetS: z.number().int().min(0).max(100_000) }).strict()
  tools.push(
    makeTool({
      name: appToolName(APP, 'scrub'),
      title: 'scrub',
      description: 'Seek the recorded history to in-game seconds after boot (the deterministic replay).',
      inputSchema: ScrubInput,
      outputSchema: Updated,
      jsonSchema: z.toJSONSchema(ScrubInput),
      execute: async ({ offsetS }) => {
        await handle.dispatch({ type: 'scrub', offsetS })
        return { updated: true }
      },
    }),
  )

  // audio
  const AudioInput = z.object({ enabled: z.boolean() }).strict()
  tools.push(
    makeTool({
      name: appToolName(APP, 'audio'),
      title: 'audio',
      description:
        'Turn the synthesized city ambience on or off. It starts off; the browser may keep it silent until a user gesture.',
      inputSchema: AudioInput,
      outputSchema: Updated,
      jsonSchema: z.toJSONSchema(AudioInput),
      execute: async ({ enabled }) => {
        await handle.dispatch({ type: 'audio', enabled })
        return { updated: true }
      },
    }),
  )

  // dispatch
  tools.push(
    makeTool({
      name: appToolName(APP, 'dispatch'),
      title: 'dispatch',
      description: 'Dispatch a task to an idle agent (a refused dispatch is a visible queued event).',
      inputSchema: Empty,
      outputSchema: Updated,
      jsonSchema: z.toJSONSchema(Empty),
      execute: async () => {
        await handle.dispatch({ type: 'dispatch' })
        return { updated: true }
      },
    }),
  )

  // onboard
  const OnboardInput = z.object({ connectorId: z.string().min(1).max(200) }).strict()
  tools.push(
    makeTool({
      name: appToolName(APP, 'onboard'),
      title: 'onboard',
      description: 'Onboard one connector: its building rises from a free plot.',
      inputSchema: OnboardInput,
      outputSchema: Updated,
      jsonSchema: z.toJSONSchema(OnboardInput),
      execute: async ({ connectorId }) => {
        await handle.dispatch({ type: 'onboard', connectorId })
        return { updated: true }
      },
    }),
  )

  // layout-edit
  const Rotation = z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])
  const LayoutEditInput = z.union([
    z
      .object({
        kind: z.literal('move-building'),
        buildingId: z.string().min(1).max(200),
        plot: z.number().int().min(0).max(1023),
        rotation: Rotation.optional(),
      })
      .strict(),
    z
      .object({
        kind: z.literal('rotate-building'),
        buildingId: z.string().min(1).max(200),
        rotation: Rotation,
      })
      .strict(),
    z
      .object({
        kind: z.literal('add-road'),
        from: z.string().min(1).max(200),
        to: z.string().min(1).max(200),
      })
      .strict(),
    z.object({ kind: z.literal('remove-road'), segmentId: z.string().min(1).max(200) }).strict(),
    z
      .object({
        kind: z.literal('district-style'),
        domain: z.string().min(1).max(50),
        archetype: z.enum(['gateway', 'datahall', 'workshop', 'storehouse', 'studio', 'docks']),
      })
      .strict(),
    z.object({ kind: z.literal('reset') }).strict(),
  ])
  const LayoutEditResult = z.object({ ok: z.boolean(), reason: z.string().min(1).max(200).optional() }).strict()
  tools.push(
    makeTool({
      name: appToolName(APP, 'layout-edit'),
      title: 'layout edit',
      description:
        'Submit one city layout edit: move or rotate a connector building onto a plot, draw or remove a road between intersections, set a district style, or restore the derived layout.',
      inputSchema: LayoutEditInput,
      outputSchema: LayoutEditResult,
      jsonSchema: z.toJSONSchema(LayoutEditInput),
      execute: async (edit) => {
        const result = await handle.dispatch({ type: 'layout-edit', ...edit })
        const r = result as { ok: boolean; reason?: string }
        return r.reason ? { ok: r.ok, reason: r.reason } : { ok: r.ok }
      },
    }),
  )

  // ---- NPC interaction tools ---------------------------------------------------

  const NpcResponseSchema = z
    .object({
      npcId: z.string().min(1).max(200),
      npcName: z.string().min(1).max(200),
      role: z.string().min(1).max(50),
      district: z.string().min(1).max(100),
      response: z.string().min(1).max(1000),
      emotion: z.enum(['happy', 'neutral', 'worried', 'angry', 'tired']),
      gesture: z.enum(['nod', 'wave', 'point', 'shrug', 'shake']),
      duration: z.number().int().min(1).max(30),
    })
    .strict()
  tools.push(
    makeTool({
      name: appToolName(APP, 'npc-dialogue'),
      title: 'npc dialogue',
      description:
        'Initiate a conversation with an NPC character by ID. Returns their response, emotion, gesture, and duration.',
      inputSchema: z.object({ npcId: z.string().min(1).max(200), prompt: z.string().min(1).max(500) }).strict(),
      outputSchema: NpcResponseSchema,
      jsonSchema: z.toJSONSchema(z.object({ npcId: z.string().min(1).max(200), prompt: z.string().min(1).max(500) })),
      execute: async ({ npcId, prompt }) => handle.npcDialogue(npcId, prompt),
    }),
  )

  const NpcInfoSchema = z
    .array(
      z
        .object({
          npcId: z.string().min(1).max(200),
          npcName: z.string().min(1).max(200),
          role: z.string().min(1).max(50),
          district: z.string().min(1).max(100),
          distance: z.number().int().min(0),
        })
        .strict(),
    )
    .max(20)
  tools.push(
    makeTool({
      name: appToolName(APP, 'npc-nearby'),
      title: 'npc nearby',
      description:
        'List NPCs near the current selection or avatar position, with distance.',
      inputSchema: Empty,
      outputSchema: NpcInfoSchema,
      jsonSchema: z.toJSONSchema(Empty),
      readOnly: true,
      execute: async () => handle.npcNearby(),
    }),
  )

  // ---- Read tools: each reads handle.getState() ----------------------------

  // get-context (read-only)
  const ContextSchema = z
    .object({
      mode: z.enum(['LIVE', 'SIMULATED']),
      activity: z.enum(['quiet', 'demo']),
      speed: Speed,
      view: z.enum(['3d', '2d']),
      clock: z.number().int().min(0),
      day: z.number().int().min(1),
      selection: SelectInput.nullable(),
      characters: z
        .array(
          z
            .object({
              id: z.string().min(1).max(200),
              kind: z.enum(['ai', 'npc']),
              role: z.string().min(1).max(50),
              state: z.string().min(1).max(30),
              context: z.number().int().min(0).max(100),
            })
            .strict(),
        )
        .max(50),
      buildings: z
        .array(
          z
            .object({
              id: z.string().min(1).max(200),
              name: z.string().min(1).max(200),
              category: z.enum(['core', 'connector']),
              online: z.boolean(),
              packStatus: z.string().min(1).max(50),
              toolCount: z.number().int().min(0),
            })
            .strict(),
        )
        .max(200),
      recentEvents: z
        .array(
          z
            .object({
              type: z.string().min(1).max(50),
              detail: z.string().max(500),
              provenance: z.enum(['simulated', 'live']),
            })
            .strict(),
        )
        .max(20),
    })
    .strict()
  tools.push(
    makeTool({
      name: appToolName(APP, 'get-context'),
      title: 'get context',
      description:
        'Read the city context: mode, activity, speed, view, clock, the current selection, the population and building lists, and the recent activity feed. Read-only context, the same state the inspector shows.',
      inputSchema: Empty,
      outputSchema: ContextSchema,
      jsonSchema: z.toJSONSchema(Empty),
      readOnly: true,
      execute: async () => {
        const state = handle.getState()
        return state as z.infer<typeof ContextSchema>
      },
    }),
  )

  // ---- Special read tool: overstory.city.perf -----------------------------

  const PerfSchema = z
    .object({
      snapshotTransport: z.enum(['shared', 'transfer']),
    })
    .strict()
  tools.push(
    makeTool({
      name: appToolName(APP, 'perf'),
      title: 'perf',
      description: 'Read the engine performance snapshot: the transport mode for snapshots.',
      inputSchema: Empty,
      outputSchema: PerfSchema,
      jsonSchema: z.toJSONSchema(Empty),
      readOnly: true,
      execute: async () => {
        const perf = handle.getPerf()
        return { snapshotTransport: perf.snapshotTransport }
      },
    }),
  )

  return tools
}
