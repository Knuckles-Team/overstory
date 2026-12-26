/**
 * @file adapters/graph.ts
 * @description Reference adapter #1 — the property graph (KG).
 *
 * Reads the closed graph (OVERSTORY-API-R012.13): edges with both their ends, so
 * {@link ModalityAdapter.toGraph} passes straight into the 2D and 3D renderers.
 *
 * ⚠ Filters are applied in the browser to that bounded read. `capabilities().notes.filters`
 * says so beside the filter bar; the property graph modality filters in the engine.
 */
import { Network } from 'lucide-react'

import { readClosedGraph, readTypeCounts, type ClosedGraph } from '@/lib/arbora-api/graph'

import type { ExecuteRequest, IntrospectRequest, ModalityAdapter, PivotRequest } from '../adapter'
import { applyFilterSet, describeFilterSet } from '../filters'
import type {
  AdapterCapabilities,
  FilterSet,
  GraphProjection,
  Pivot,
  ResultSet,
  RowSet,
  SchemaNode,
  SchemaTree,
  Row,
} from '../types'
import { EMPTY_FILTER_SET, MINIMAL_FILTER_OPERATORS } from '../types'

import { refusalText } from './graph-rows'

const ID = 'graph'

export interface GraphQuery {
  /** Isolated (degree-0) nodes are excluded by default — they make the 3D view a fog. */
  includeIsolated: boolean
  /** Carried into `execute`, which applies them; see the file header. */
  filters: FilterSet
}

export interface GraphResultNode extends Row {
  id: string
  name: string
  type: string
  degree: number
}

export interface GraphResultPayload {
  nodes: GraphResultNode[]
  edges: { source: string; target: string; type: string; weight: number }[]
  /** Nodes the server returned, before the client-side residual. */
  serverNodeCount: number
  truncated: boolean
}

const CAPABILITIES: AdapterCapabilities = {
  introspect: true,
  filters: MINIMAL_FILTER_OPERATORS,
  freeTextSearch: true,
  sort: true,
  rawQuery: false,
  graphProjection: true,
  pivots: true,
  live: false,
  notes: {
    filters:
      'Filters are applied in the browser to the nodes this read returned, so a match count describes that sample, not the whole graph. The Property Graph modality filters in the engine.',
    rawQuery: 'This modality has no text query language here. Use the UQL modality for your own query.',
  },
}

const FIELD_NODES: SchemaNode[] = [
  { id: 'name', label: 'name', kind: 'field', dataType: 'string' },
  { id: 'type', label: 'type', kind: 'field', dataType: 'string' },
  { id: 'id', label: 'id', kind: 'field', dataType: 'string' },
  { id: 'degree', label: 'degree', kind: 'field', dataType: 'number' },
]

async function introspect({ signal }: IntrospectRequest): Promise<SchemaTree> {
  try {
    const counts = await readTypeCounts(signal)
    const types = counts.map(({ type, count }) => ({
      id: `type:${type}`,
      label: type,
      kind: 'collection' as const,
      count,
    }))
    return {
      adapterId: ID,
      roots: [
        { id: 'types', label: 'Node types', kind: 'source', children: types },
        { id: 'fields', label: 'Fields', kind: 'source', children: FIELD_NODES },
      ],
      unavailable: false,
    }
  } catch (error) {
    if (signal.aborted) throw error
    return { adapterId: ID, roots: [], unavailable: true, note: refusalText(error) }
  }
}

function toResultNodes({ nodes, edges }: ClosedGraph): GraphResultNode[] {
  const degree = new Map<string, number>()
  for (const id of edges.flatMap((edge) => [edge.source, edge.target])) degree.set(id, (degree.get(id) ?? 0) + 1)
  return nodes.map((node) => ({ ...node, degree: degree.get(node.id) ?? 0 }))
}

function emptyResult(degraded: string, elapsedMs: number): ResultSet<GraphResultPayload> {
  return {
    adapterId: ID,
    shape: 'graph',
    payload: { nodes: [], edges: [], serverNodeCount: 0, truncated: false },
    stats: { elapsedMs, rowCount: 0, truncated: false },
    degraded,
    sources: [],
  }
}

function matchedResult(graph: ClosedGraph, filters: FilterSet, elapsedMs: number): ResultSet<GraphResultPayload> {
  const matched = applyFilterSet(toResultNodes(graph), filters) as GraphResultNode[]
  const kept = new Set(matched.map((node) => node.id))
  const edges = graph.edges.filter((edge) => kept.has(edge.source) && kept.has(edge.target))
  const fewer = matched.length < graph.nodes.length
  return {
    adapterId: ID,
    shape: 'graph',
    payload: {
      nodes: matched,
      edges: edges.map(({ source, target, type }) => ({ source, target, type, weight: 1 })),
      serverNodeCount: graph.nodes.length,
      truncated: graph.truncated,
    },
    stats: {
      elapsedMs,
      rowCount: matched.length,
      truncated: graph.truncated || fewer,
      note: fewer
        ? `${String(matched.length)} of ${String(graph.nodes.length)} returned nodes matched in the browser.`
        : undefined,
    },
    degraded: null,
    sources: [],
  }
}

async function execute({ query, signal }: ExecuteRequest<GraphQuery>): Promise<ResultSet<GraphResultPayload>> {
  const started = Date.now()
  try {
    const graph = await readClosedGraph(query.includeIsolated, signal)
    return matchedResult(graph, query.filters, Date.now() - started)
  } catch (error) {
    if (signal.aborted) throw error
    return emptyResult(refusalText(error), Date.now() - started)
  }
}

function toRows(result: ResultSet<GraphResultPayload>): RowSet {
  return {
    columns: [
      { key: 'id', label: 'id', type: 'string' },
      { key: 'name', label: 'name', type: 'string' },
      { key: 'type', label: 'type', type: 'string' },
      { key: 'degree', label: 'degree', type: 'number' },
    ],
    rows: result.payload.nodes,
  }
}

function toGraph(result: ResultSet<GraphResultPayload>): GraphProjection {
  return {
    nodes: result.payload.nodes.map((node) => ({
      id: node.id,
      label: node.name || node.id,
      type: node.type,
      properties: node,
    })),
    edges: result.payload.edges.map((edge) => ({
      source: edge.source,
      target: edge.target,
      type: edge.type,
      weight: edge.weight,
    })),
    truncated: result.payload.truncated,
  }
}

/** True for something that can be the subject of a SPARQL triple pattern. */
function looksLikeIri(value: string): boolean {
  return /^(https?:|urn:)\S+$/i.test(value)
}

function pivots({ selection }: PivotRequest<GraphResultPayload>): Pivot[] {
  const offers: Pivot[] = []
  const type = typeof selection.data.type === 'string' ? selection.data.type : selection.type
  if (type) {
    offers.push({
      id: `graph:type:${type}`,
      label: `All ${type} nodes`,
      description: 'Re-run this modality filtered to the selected node type.',
      targetAdapterId: ID,
      filters: { ...EMPTY_FILTER_SET, clauses: [{ id: 'pivot-type', field: 'type', op: 'eq', value: type }] },
    })
  }
  if (looksLikeIri(selection.id)) {
    offers.push({
      id: `sparql:describe:${selection.id}`,
      label: 'Describe in SPARQL',
      description: 'Open this entity in the RDF modality and list its predicates.',
      targetAdapterId: 'sparql',
      filters: EMPTY_FILTER_SET,
      seedQuery: `SELECT ?p ?o WHERE { <${selection.id}> ?p ?o } LIMIT 100`,
    })
  }
  return offers
}

const graphAdapter: ModalityAdapter<GraphQuery, GraphResultPayload> = {
  id: ID,
  label: 'Knowledge Graph',
  description: 'Entities and the relationships between them, as the engine stores them.',
  icon: Network,
  capabilities: () => CAPABILITIES,
  introspect,
  compile: ({ filters }) => ({ includeIsolated: false, filters }),
  describe: (query) => `nodes ${describeFilterSet(query.filters)}`,
  execute,
  toRows,
  toGraph,
  pivots,
}

export default graphAdapter
