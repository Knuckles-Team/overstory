/**
 * @file webmcp.ts
 * @description The city's WebMCP operator surface (OVERSTORY-CITYHOST-R005,
 * constitution R-IV). Every operator-facing city action is a tool that sends
 * one `CityAction` through `handle.dispatch`; the two reads answer
 * `handle.getState()` and `handle.getPerf()`. `dispatch` returns nothing, so
 * the verdict of a layout edit reaches the operator through the engine: a
 * preview raises the `confirm` event and `confirm-edit` settles it. The
 * handle has no query method, so the city has no NPC dialogue tool.
 */
// spec: OVERSTORY-CITYHOST-R005
import { z } from 'zod'
import type { CityAction, CityHandle, CitySnapshot, PerfSample } from '@knuckles-team/arbora-city/engine'
import { LAYOUT_ARCHETYPES, LAYOUT_ROTATIONS } from '@knuckles-team/arbora-city/source'
import { appToolName } from '@/lib/apps/contract'
import { makeTool } from '@/lib/webmcp/tools'
import type { WebMcpToolDefinition } from '@/lib/webmcp/types'

const APP = 'city'
const SOURCE = 'overstory:src/apps/city/webmcp.ts'

/**
 * The simulation speeds the engine offers, in percent (0 pauses, 100 is
 * normal). The WebMCP canonical JSON carries safe integers only, so every
 * tool input and output here is integral.
 */
const SPEED_PERCENTS = [0, 50, 100, 125, 150, 200, 400, 800, 2000] as const

const Id = z.string().min(1).max(200)
const SpeedPercent = z.literal(SPEED_PERCENTS)
const Rotation = z.literal(LAYOUT_ROTATIONS)

const Empty = z.object({}).strict()
const Updated = z.object({ updated: z.literal(true) }).strict()

const ViewInput = z.object({ view: z.enum(['3d', '2d']) }).strict()
const FocusInput = z
  .object({ x: z.number().int().min(-500).max(500), z: z.number().int().min(-500).max(500) })
  .strict()
const SelectInput = z.object({ kind: z.enum(['character', 'building']), id: Id }).strict()
const SpeedInput = z.object({ speedPercent: SpeedPercent }).strict()
const ActivityInput = z.object({ mode: z.enum(['quiet', 'demo']) }).strict()
const ScrubInput = z.object({ offsetS: z.number().int().min(0).max(100_000) }).strict()
const AudioInput = z.object({ enabled: z.boolean() }).strict()
const OnboardInput = z.object({ connectorId: Id }).strict()
const BuildingInput = z.object({ buildingId: Id }).strict()
const ConfirmInput = z.object({ planRef: Id }).strict()

const LayoutEditInput = z.union([
  z
    .object({
      kind: z.literal('move-building'),
      buildingId: Id,
      plot: z.number().int().min(0).max(1023),
      rotation: Rotation.optional(),
    })
    .strict(),
  z.object({ kind: z.literal('rotate-building'), buildingId: Id, rotation: Rotation }).strict(),
  z.object({ kind: z.literal('add-road'), from: Id, to: Id }).strict(),
  z.object({ kind: z.literal('remove-road'), segmentId: Id }).strict(),
  z
    .object({
      kind: z.literal('district-style'),
      domain: z.string().min(1).max(50),
      archetype: z.enum(LAYOUT_ARCHETYPES),
    })
    .strict(),
  z.object({ kind: z.literal('reset') }).strict(),
])

/** `CitySnapshot` of the engine handle in integers, bounded for the WebMCP output budget. */
const SnapshotOutput = z
  .object({
    status: z.enum(['booting', 'ready', 'error']),
    error: z.string().max(2000).optional(),
    source: z.enum(['arbora', 'demo']),
    view: z.enum(['3d', '2d']),
    speedPercent: z.number().int().min(0).max(2000),
    activity: z.enum(['quiet', 'demo']),
    cameraMode: z.string().max(50),
    clock: z.number().int().min(0),
    day: z.number().int().min(0),
    selection: SelectInput.nullable(),
    quality: z.enum(['low', 'medium', 'high', 'auto']),
    seed: z.number().int(),
    reducedMotion: z.boolean(),
    scenario: z
      .object({ id: Id, title: z.string().max(200) })
      .strict()
      .nullable(),
  })
  .strict()

/** `PerfSample` of the engine handle, each figure rounded. */
const PerfOutput = z
  .object({
    view: z.enum(['3d', '2d']),
    tier: z.string().max(50),
    drawCalls: z.number().int().min(0),
    triangles: z.number().int().min(0),
    geometries: z.number().int().min(0),
    textures: z.number().int().min(0),
    programs: z.number().int().min(0),
    avgFps: z.number().int().min(0),
    floorFps: z.number().int().min(0),
    slowFrames: z.number().int().min(0),
  })
  .strict()

/**
 * The snapshot in the integers the WebMCP canonical JSON carries. It names each field it reports, so the
 * engine's bulk context (characters, buildings, events, scene forms) and any field a later engine adds stay
 * out of the WebMCP output budget this schema bounds.
 */
function contextOf(state: CitySnapshot): z.infer<typeof SnapshotOutput> {
  return {
    status: state.status,
    ...(state.error === undefined ? {} : { error: state.error }),
    source: state.source,
    view: state.view,
    speedPercent: Math.round(state.speed * 100),
    activity: state.activity,
    cameraMode: state.cameraMode,
    clock: Math.floor(state.clock),
    day: Math.floor(state.day),
    selection: state.selection,
    quality: state.quality,
    seed: state.seed,
    reducedMotion: state.reducedMotion,
    scenario: state.scenario,
  }
}

/** The perf sample with each figure rounded. */
function perfOf(sample: PerfSample): z.infer<typeof PerfOutput> {
  return {
    view: sample.view,
    tier: sample.tier,
    drawCalls: Math.round(sample.drawCalls),
    triangles: Math.round(sample.triangles),
    geometries: Math.round(sample.geometries),
    textures: Math.round(sample.textures),
    programs: Math.round(sample.programs),
    avgFps: Math.round(sample.avgFps),
    floorFps: Math.round(sample.floorFps),
    slowFrames: Math.round(sample.slowFrames),
  }
}

function cityTool<Input, Output>(
  name: string,
  description: string,
  input: z.ZodType<Input>,
  output: z.ZodType<Output>,
  execute: (value: Input) => Output,
  readOnly = false,
): WebMcpToolDefinition {
  return makeTool({
    name: appToolName(APP, name),
    title: name.replace(/-/g, ' '),
    description,
    inputSchema: input,
    outputSchema: output,
    jsonSchema: z.toJSONSchema(input),
    readOnly,
    source: SOURCE,
    execute,
  })
}

/** The city's full operator surface over one mounted engine handle. */
export function buildCityTools(handle: CityHandle): readonly WebMcpToolDefinition[] {
  const cityAction = <Input>(
    name: string,
    description: string,
    input: z.ZodType<Input>,
    toAction: (value: Input) => CityAction,
  ) =>
    cityTool(name, description, input, Updated, (value) => {
      handle.dispatch(toAction(value))
      return { updated: true as const }
    })
  return [
    cityTool(
      'get-context',
      'Read the city state: boot status, data source, view, speed in percent, activity mode, camera mode, clock, day, selection, quality and the demo scenario.',
      Empty,
      SnapshotOutput,
      () => contextOf(handle.getState()),
      true,
    ),
    cityTool(
      'perf',
      'Read one renderer measurement: the quality tier, draw calls, triangles, geometries, textures, programs and the measured frame rates.',
      Empty,
      PerfOutput,
      () => perfOf(handle.getPerf()),
      true,
    ),
    cityAction(
      'set-view',
      "Swap the city's view between the 3D scene and the accessible 2D schematic.",
      ViewInput,
      ({ view }) => ({
        type: 'setView',
        view,
      }),
    ),
    cityAction('focus', 'Ease the city view toward one ground point (x, z).', FocusInput, ({ x, z: zPos }) => ({
      type: 'focus',
      x,
      z: zPos,
    })),
    cityAction('overview', 'Ease the city view back to the city overview.', Empty, () => ({ type: 'overview' })),
    cityAction('select', 'Select one character or building; the inspector opens on it.', SelectInput, (hit) => ({
      type: 'setSelected',
      hit,
    })),
    cityAction('clear-selection', 'Clear the current selection.', Empty, () => ({ type: 'setSelected', hit: null })),
    cityAction('start-tour', 'Open the first-visit tour again.', Empty, () => ({ type: 'startTour' })),
    cityAction(
      'set-speed',
      'Set the simulation speed in percent: 0 (paused), 50, 100 (normal), 125, 150, 200, 400, 800 or 2000.',
      SpeedInput,
      ({ speedPercent }) => ({ type: 'speed', value: speedPercent / 100 }),
    ),
    cityAction(
      'set-activity-mode',
      'Switch the activity mode: quiet (motion follows real activity) or demo (continuous, labelled behaviour).',
      ActivityInput,
      ({ mode }) => ({ type: 'setActivity', mode }),
    ),
    cityAction('scrub', 'Seek the recorded history to in-game seconds after boot.', ScrubInput, ({ offsetS }) => ({
      type: 'scrub',
      offsetS,
    })),
    cityAction('audio', 'Turn the city ambience on or off.', AudioInput, ({ enabled }) => ({
      type: 'setAudio',
      on: enabled,
    })),
    cityAction(
      'dispatch',
      'Dispatch a task to an idle agent; a refused dispatch shows as a queued event.',
      Empty,
      () => ({
        type: 'dispatch',
      }),
    ),
    cityAction(
      'onboard',
      'Onboard one connector: its building rises from a free plot.',
      OnboardInput,
      ({ connectorId }) => ({
        type: 'onboard',
        connectorId,
      }),
    ),
    cityAction(
      'layout-edit',
      'Submit one layout edit: move or rotate a building, draw or remove a road, set a district style, or restore the derived layout. A stored edit first shows a preview that confirm-edit settles.',
      LayoutEditInput,
      (edit) => ({ type: 'layoutEdit', edit }),
    ),
    cityAction('enter-building', 'Enter one building interior.', BuildingInput, ({ buildingId }) => ({
      type: 'enterBuilding',
      buildingId,
    })),
    cityAction('exit-interior', 'Leave the building interior.', Empty, () => ({ type: 'exitInterior' })),
    cityAction('toggle-first-person', 'Toggle the first-person street camera.', Empty, () => ({
      type: 'toggleFirstPerson',
    })),
    cityAction(
      'confirm-edit',
      'Confirm the previewed layout edit named by its plan reference.',
      ConfirmInput,
      ({ planRef }) => ({
        type: 'confirm',
        planRef,
      }),
    ),
  ]
}
