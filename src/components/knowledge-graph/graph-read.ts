import { z } from 'zod'
import { ApiError } from '@/lib/api-validation'
import type { Graph3DEdge, Graph3DPayload } from '@/components/knowledge-graph-3d/model'
import {
  NODE_TYPE_LIMIT,
  readClosedGraph,
  readEdges,
  readNodes,
  readTotals,
  readTypeCounts,
} from '@/lib/arbora-api/graph'
import { ArboraApiError, invoke } from '@/lib/arbora-api/invoke'
import { buildClassIndex, type ClassIndex, type SchemaTerm } from '@/lib/graph-semantics'
import { isOperationAbsent } from '@/lib/graph-expand'
import type { NodeTypeBreakdownData } from './NodeTypeBreakdown'

import type { GraphNode, GraphRelationship } from './GraphAdapter'
export type { GraphNode, GraphRelationship } from './GraphAdapter'

export interface GraphStats {
  total_nodes: number
  total_relationships: number
}

/** True when arbora refused this person; protected data on the page must go. */
export const isDenied = (error: unknown): boolean =>
  (error instanceof ArboraApiError || error instanceof ApiError) && (error.status === 401 || error.status === 403)

/** The four reads of the graph pages (OVERSTORY-API-R012.13); what a person may read is arbora's decision. */
export async function readGraphStats(signal?: AbortSignal): Promise<GraphStats> {
  const { nodes, edges } = await readTotals(signal)
  return { total_nodes: nodes, total_relationships: edges }
}
export const readGraphNodes = (type: string | null, signal?: AbortSignal): Promise<GraphNode[]> =>
  readNodes(type, signal)
export const readGraphRelationships = (signal?: AbortSignal): Promise<GraphRelationship[]> => readEdges(signal)
export async function readGraphNodeTypes(signal?: AbortSignal): Promise<NodeTypeBreakdownData> {
  const counts = await readTypeCounts(signal)
  return {
    by_type: Object.fromEntries(counts.map(({ type, count }) => [type, count])),
    type_count: counts.length,
    total_typed_nodes: counts.reduce((sum, { count }) => sum + count, 0),
    truncated: counts.length >= NODE_TYPE_LIMIT,
  }
}

/** The closed graph for the 3D canvas: edges name their ends by position. */
export async function readGraph3d(withIsolated: boolean, signal?: AbortSignal): Promise<Graph3DPayload> {
  const [graph, totals] = await Promise.all([readClosedGraph(withIsolated, signal), readTotals(signal)])
  const position = new Map(graph.nodes.map((node, index) => [node.id, index]))
  const edges = new Map<string, Graph3DEdge>()
  for (const { source, target, type } of graph.edges) {
    const s = position.get(source)
    const t = position.get(target)
    if (s === undefined || t === undefined) continue
    const key = JSON.stringify([s, t, type])
    const known = edges.get(key)
    if (known) known.w += 1
    else edges.set(key, { s, t, r: type, w: 1 })
  }
  const connected = new Set([...edges.values()].flatMap(({ s, t }) => [s, t])).size
  return {
    nodes: graph.nodes,
    edges: [...edges.values()],
    total_nodes: graph.nodes.length,
    total_relationships: graph.edges.length,
    engine_total_nodes: totals.nodes,
    engine_total_relationships: totals.edges,
    connected_nodes: connected,
    isolated_nodes: totals.nodes - connected,
    truncated: graph.truncated,
    source_graphs: [],
    degraded_graphs: [],
    available: true,
  }
}

// ── Class ancestry for node color and shape (OVERSTORY-APPS-R030.11.2, .4) ─────────────────────
export const CLASSES_OP = 'eg.reasoning.GraphSchemaClasses'
export const CLASSES_UNAVAILABLE = 'Class hierarchy unavailable'

export type ClassesState =
  | { status: 'ready'; index: ClassIndex; digest: string }
  | { status: 'unavailable'; notice: typeof CLASSES_UNAVAILABLE }

const classesPageSchema = z
  .object({
    composed_digest: z.string(),
    next_cursor: z.string().nullable().optional(),
    terms: z.array(
      z.object({ iri: z.string(), kind: z.string().optional(), local_name: z.string().optional() }).loose(),
    ),
  })
  .loose()

const CLASS_PAGE = 1000
const MAX_CLASS_PAGES = 20
const classesCache = new Map<string, ClassesState>()

/** Forget what was read; the next read asks the engine again. */
export function resetClassesCache(): void {
  classesCache.clear()
}

/**
 * Read the classes of the composed schema once per schema digest and build the ancestry map.
 * `digest` names the schema the caller already knows; a read for a known digest is served from memory.
 * A refused or absent read gives the unavailable state, and no ancestry is invented.
 */
export async function readGraphClasses(
  signal?: AbortSignal,
  digest = 'current',
  read: typeof invoke = invoke,
): Promise<ClassesState> {
  const cached = classesCache.get(digest)
  if (cached?.status === 'ready') return cached
  try {
    const terms: SchemaTerm[] = []
    let cursor: string | undefined
    let composed = ''
    for (let page = 0; page < MAX_CLASS_PAGES; page++) {
      const view = await read(
        CLASSES_OP,
        { kind: 'class', limit: CLASS_PAGE, ...(cursor ? { cursor } : {}) },
        classesPageSchema,
        { signal },
      )
      composed = view.composed_digest
      terms.push(...(view.terms as SchemaTerm[]))
      if (!view.next_cursor) break
      cursor = view.next_cursor
    }
    const state: ClassesState = { status: 'ready', index: buildClassIndex(terms), digest: composed }
    classesCache.set(digest, state)
    classesCache.set(composed, state)
    return state
  } catch (error) {
    if (signal?.aborted) throw error
    if (isOperationAbsent(error) || error instanceof Error)
      return { status: 'unavailable', notice: CLASSES_UNAVAILABLE }
    throw error
  }
}
