/**
 * Browser adapter for the Arbora `query.uql` operation. OVERSTORY-API-R012:
 * replaces the host's `/api/enhanced/graph/query` route. The text is UQL; no
 * Cypher reaches the operation, and read-only enforcement is Arbora's.
 */
import { z } from 'zod'
import { invoke } from './invoke'

const uqlResultSchema = z.unknown()
const engineRowsSchema = z.object({
  Rows: z.object({
    columns: z.array(z.string()),
    rows: z.array(
      z
        .object({
          id: z.string(),
          score: z.number().nullish(),
          channels: z.array(z.unknown()).default([]),
          provenance: z.record(z.string(), z.unknown()).nullish(),
          knowledge: z
            .object({ projection: z.record(z.string(), z.unknown()).nullish() })
            .loose()
            .nullish(),
        })
        .loose(),
    ),
  }),
})
const ROW_KEYS = ['results', 'hits', 'items', 'rows', 'tasks', 'sources', 'servers'] as const

/** One flat row per match: its id, the fields it returns and the channels that hold a value. */
function engineRows({ Rows }: z.infer<typeof engineRowsSchema>): Record<string, unknown>[] {
  return Rows.rows.map((row) => {
    const flat: Record<string, unknown> = { id: row.id, ...row.provenance, ...row.knowledge?.projection }
    if (row.score != null) flat.score = row.score
    Rows.columns.forEach((column, index) => {
      if (row.channels[index] != null) flat[column] = row.channels[index]
    })
    return flat
  })
}

/** Project an operation value onto a list of row objects. */
export function uqlRows(value: unknown): Record<string, unknown>[] {
  let rows: unknown = value
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    if ('Rows' in value) return engineRows(engineRowsSchema.parse(value))
    const record = value as Record<string, unknown>
    const key = ROW_KEYS.find((k) => Array.isArray(record[k]))
    rows = key ? record[key] : [record]
  }
  if (!Array.isArray(rows)) return []
  return rows.filter((row): row is Record<string, unknown> => !!row && typeof row === 'object' && !Array.isArray(row))
}

/** Run one UQL text and return its rows. */
export async function runUql(
  text: string,
  params: Record<string, unknown> = {},
  signal?: AbortSignal,
): Promise<Record<string, unknown>[]> {
  const value = await invoke('query.uql', { text, params }, uqlResultSchema, { signal })
  return uqlRows(value)
}
