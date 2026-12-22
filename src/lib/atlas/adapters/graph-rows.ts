/**
 * @file adapters/graph-rows.ts
 * @description What the two graph modalities share: how a read becomes a result set, and the
 * node types as a tree (OVERSTORY-API-R012.13).
 */
import { NODE_TYPE_LIMIT, readTypeCounts } from '@/lib/arbora-api/graph'
import { ArboraApiError } from '@/lib/arbora-api/invoke'

import type { ExecuteRequest, IntrospectRequest } from '../adapter'
import type { ResultSet, Row, RowSet, SchemaTree } from '../types'

export const TYPE_LIMIT = NODE_TYPE_LIMIT

/** Why arbora did not answer, in its own words where it gives any. */
export function refusalText(error: unknown): string {
  if (error instanceof ArboraApiError && typeof error.details.reason === 'string') return error.details.reason
  return error instanceof Error ? error.message : String(error)
}

function resultOf(adapterId: string, rows: Row[], limit: number, elapsedMs: number, degraded: string | null) {
  const full = degraded === null && rows.length >= limit
  return {
    adapterId,
    shape: rows.length > 0 ? ('rows' as const) : ('empty' as const),
    payload: rows,
    stats: {
      elapsedMs,
      rowCount: rows.length,
      truncated: full,
      note: full ? `The limit of ${String(limit)} rows is reached; there may be more.` : undefined,
    },
    degraded,
    sources: [],
  }
}

/** Run one read. A refusal becomes the reason beside an empty result; a cancelled read stays an error. */
export async function readRows(
  adapterId: string,
  { query, signal }: ExecuteRequest<{ limit: number }>,
  read: () => Promise<Row[]>,
): Promise<ResultSet<Row[]>> {
  const started = Date.now()
  try {
    const rows = await read()
    return resultOf(adapterId, rows, query.limit, Date.now() - started, null)
  } catch (error) {
    if (signal.aborted) throw error
    return resultOf(adapterId, [], query.limit, Date.now() - started, refusalText(error))
  }
}

/** The node types this person may see, most frequent first, and the fields a filter accepts. */
export async function typeTree(
  adapterId: string,
  { signal }: IntrospectRequest,
  seedQuery: (type: string) => string | undefined,
  fields: readonly string[],
): Promise<SchemaTree> {
  try {
    const counts = await readTypeCounts(signal)
    const types = counts.map(({ type, count }) => ({
      id: `type:${type}`,
      label: type,
      kind: 'collection' as const,
      count,
      seedQuery: seedQuery(type),
    }))
    return {
      adapterId,
      roots: [
        { id: 'types', label: 'Node types', kind: 'source', children: types },
        {
          id: 'fields',
          label: 'Fields',
          kind: 'source',
          children: fields.map((id) => ({
            id,
            label: id,
            kind: 'field',
            dataType: id === 'score' ? 'number' : 'string',
          })),
        },
      ],
      unavailable: false,
      note: counts.length >= TYPE_LIMIT ? `Only the first ${String(TYPE_LIMIT)} node types are shown.` : undefined,
    }
  } catch (error) {
    if (signal.aborted) throw error
    return { adapterId, roots: [], unavailable: true, note: refusalText(error) }
  }
}

export function rowSetOf({ payload }: ResultSet<Row[]>): RowSet {
  const keys = [...new Set(payload.flatMap((row) => Object.keys(row)))]
  return { columns: keys.map((key) => ({ key, label: key, type: 'unknown' as const })), rows: payload }
}
