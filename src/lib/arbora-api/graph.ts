/**
 * The nodes, edges and counts of the graph a person may read (OVERSTORY-API-R012.13).
 *
 * UQL gives the rows and SQL gives the two totals. A row that arbora withholds is absent
 * here too: no total is corrected and no name is guessed in the browser.
 */
import { runSql, sqlText } from './sql'
import { runUql } from './uql'

export const NODE_SAMPLE = 256
export const EDGE_SAMPLE = 1000
/** The largest closed graph the browser draws. */
export const CLOSED_NODES = 5000
export const CLOSED_EDGES = 10000
const NAME_BATCH = 200

export const NODE_TYPE_LIMIT = 200
export const TYPE_COUNTS_QUERY =
  'MATCH () |> WHERE node_type IS NOT NULL |> GROUP BY node_type AGGREGATE COUNT |> ' +
  `ORDER BY count DESC |> LIMIT ${String(NODE_TYPE_LIMIT)}`
export const TOTALS_QUERY =
  'SELECT (SELECT count(*) FROM nodes) AS total_nodes, (SELECT count(*) FROM edges) AS total_relationships'

export interface NodeRow {
  id: string
  labels: string[]
  properties: Record<string, unknown>
}

export interface EdgeRow {
  source: string
  type: string
  target: string
  /** When the edge starts and stops to hold, in milliseconds; absent when the graph says nothing. */
  validFrom?: number
  validUntil?: number
}

const text = (value: unknown, fallback: string): string =>
  typeof value === 'string' && value !== '' ? value : fallback

/** A stored instant as milliseconds: writers use seconds or milliseconds, and no date before 1973 is in the graph. */
export function instantMs(value: unknown): number | undefined {
  const parsed = typeof value === 'string' ? Date.parse(value) : value
  if (typeof parsed !== 'number' || !Number.isFinite(parsed)) return undefined
  return Math.abs(parsed) < 1e11 ? parsed * 1000 : parsed
}

function nodeRow({ id, ...fields }: Record<string, unknown>): NodeRow {
  const { node_type: nodeType, ...properties } = fields
  return { id: String(id), labels: [text(nodeType, 'Unknown')], properties }
}

function edgeRow(row: Record<string, unknown>): EdgeRow {
  const validFrom = instantMs(row.valid_from)
  const validUntil = instantMs(row.valid_until)
  return {
    source: String(row.source),
    target: String(row.target),
    type: text(row.rel, 'related'),
    ...(validFrom === undefined ? {} : { validFrom }),
    ...(validUntil === undefined ? {} : { validUntil }),
  }
}

/** A bounded sample of nodes with their properties, of one type or of all. */
export async function readNodes(type: string | null, signal?: AbortSignal, limit = NODE_SAMPLE): Promise<NodeRow[]> {
  const where = type === null ? '' : ` |> WHERE node_type = ${sqlText(type)}`
  const rows = await runUql(`MATCH ()${where} |> LIMIT ${String(limit)} WITH KNOWLEDGE`, {}, signal)
  return rows.map(nodeRow)
}

/** A bounded sample of edges. */
export async function readEdges(signal?: AbortSignal, limit = EDGE_SAMPLE): Promise<EdgeRow[]> {
  return (await runUql(`EDGES |> LIMIT ${String(limit)}`, {}, signal)).map(edgeRow)
}

export async function readTotals(signal?: AbortSignal): Promise<{ nodes: number; edges: number }> {
  const rows = await runSql(TOTALS_QUERY, signal)
  const counted = (value: unknown): number => {
    const count = Number(value)
    if (value == null || !Number.isSafeInteger(count) || count < 0) throw new Error('The graph gave no totals.')
    return count
  }
  return { nodes: counted(rows[0]?.total_nodes), edges: counted(rows[0]?.total_relationships) }
}

/** Every node type with its number of nodes, most frequent first. */
export async function readTypeCounts(signal?: AbortSignal): Promise<{ type: string; count: number }[]> {
  const rows = await runUql(TYPE_COUNTS_QUERY, {}, signal)
  return rows.map((row) => ({ type: String(row.id), count: Number(row.count) }))
}

export interface NamedNode {
  id: string
  type: string
  name: string
}

const namedNode = (row: Record<string, unknown>): NamedNode => ({
  id: String(row.id),
  type: text(row.node_type, 'Unknown'),
  name: text(row.name, String(row.id)),
})

/** The name and type of each of these nodes that the person may see. */
export async function nodesById(ids: string[], signal?: AbortSignal): Promise<NamedNode[]> {
  const batches: string[][] = []
  for (let start = 0; start < ids.length; start += NAME_BATCH) batches.push(ids.slice(start, start + NAME_BATCH))
  const found: NamedNode[] = []
  for (const batch of batches) {
    const rows = await runSql(
      `SELECT id, name, node_type FROM nodes WHERE id IN (${batch.map(sqlText).join(', ')})`,
      signal,
    )
    found.push(...rows.map(namedNode))
  }
  return found
}

export interface ClosedGraph {
  nodes: NamedNode[]
  /** Only edges whose two ends are in `nodes`. */
  edges: EdgeRow[]
  truncated: boolean
}

/** Edges with both their ends, and on request the nodes without an edge. */
export async function readClosedGraph(withIsolated: boolean, signal?: AbortSignal): Promise<ClosedGraph> {
  const [edges, sample] = await Promise.all([
    readEdges(signal, CLOSED_EDGES),
    runUql(`MATCH () |> LIMIT ${String(CLOSED_NODES)} |> RETURN name, node_type`, {}, signal),
  ])
  const nodes = new Map(sample.map((row) => [String(row.id), namedNode(row)]))
  const ends = new Set(edges.flatMap((edge) => [edge.source, edge.target]))
  const missing = [...ends].filter((id) => !nodes.has(id)).slice(0, CLOSED_NODES)
  for (const node of await nodesById(missing, signal)) nodes.set(node.id, node)
  const kept = edges.filter((edge) => nodes.has(edge.source) && nodes.has(edge.target))
  return {
    nodes: [...nodes.values()].filter((node) => withIsolated || ends.has(node.id)),
    edges: kept,
    truncated: edges.length >= CLOSED_EDGES || sample.length >= CLOSED_NODES,
  }
}
