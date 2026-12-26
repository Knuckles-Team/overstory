/** The graph reads of `@/lib/arbora-api/graph`, answered in the engine's own shape (OVERSTORY-API-R012.13). */
import type { EdgeRow, NodeRow } from '@/lib/arbora-api/graph'

export interface GraphRead {
  kind: 'totals' | 'types' | 'edges' | 'nodes'
  /** The one node type a `nodes` read asks for. */
  type: string | null
}

/** Which graph read this request is, or null when it is none. */
export function graphReadOf(url: string, init?: RequestInit): GraphRead | null {
  if (!/\/api\/v1\/ops\/query\.(?:uql|sql)$/.test(url)) return null
  const body = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as { text?: string; query?: string }
  const text = body.text ?? body.query ?? ''
  if (text.includes('total_nodes')) return { kind: 'totals', type: null }
  if (text.includes('GROUP BY node_type')) return { kind: 'types', type: null }
  if (text.startsWith('EDGES')) return { kind: 'edges', type: null }
  if (text.startsWith('MATCH ()')) return { kind: 'nodes', type: /node_type = '([^']*)'/.exec(text)?.[1] ?? null }
  return null
}

export class Refusal {
  readonly status: number
  readonly reason: string

  constructor(status: number, reason = 'refused') {
    this.status = status
    this.reason = reason
  }
}

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const meta = { registry_digest: 'digest', api_version: 'v1' }
const engineRows = (rows: object[], columns: string[] = []) => ({ Rows: { columns, rows, warnings: [] } })

const SHAPES: Record<GraphRead['kind'], (value: never) => unknown> = {
  totals: ({ nodes, edges }: { nodes: number; edges: number }) => ({
    columns: ['total_nodes', 'total_relationships'],
    rows: [[nodes, edges]],
    warnings: [],
  }),
  types: (counts: Record<string, number>) =>
    engineRows(
      Object.entries(counts).map(([id, count]) => ({ id, channels: [count], provenance: { node_type: id } })),
      ['count'],
    ),
  edges: (edges: EdgeRow[]) =>
    engineRows(
      edges.map(({ source, target, type, validFrom, validUntil }, index) => ({
        id: `${source}|${target}|${String(index)}`,
        channels: [],
        provenance: { source, target, rel: type, valid_from: validFrom, valid_until: validUntil },
      })),
    ),
  nodes: (nodes: NodeRow[]) =>
    engineRows(
      nodes.map(({ id, labels, properties }) => ({
        id,
        channels: [],
        knowledge: { projection: { ...properties, node_type: labels[0] } },
      })),
    ),
}

export function graphReply({ kind }: GraphRead, value: unknown): Response {
  if (value instanceof Refusal) {
    const error = {
      code: 'REFUSED',
      source: 'arbora',
      message: value.reason,
      retryable: false,
      details: { reason: value.reason },
    }
    return reply({ ok: false, error, meta }, value.status)
  }
  return reply({ ok: true, result: SHAPES[kind](value as never), meta })
}

/** A `fetch` that serves the session and the graph reads; `answer` gives the totals, counts, edges or nodes. */
export function graphFetch(answer: (read: GraphRead) => unknown): typeof fetch {
  return async (input, init) => {
    const url = String(input)
    if (url === '/auth/session') return reply({ authenticated: true, csrf_token: 'csrf-test' })
    const read = graphReadOf(url, init)
    return read ? graphReply(read, await answer(read)) : reply([])
  }
}
