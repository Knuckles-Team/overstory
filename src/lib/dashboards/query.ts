/**
 * @file query.ts
 * @description Runs one panel query (OVERSTORY-DASH-R004). The query goes through the
 * Atlas UQL adapter, which posts to the governed graph query route served by arbora.
 * The browser never contacts a source. Unsafe text is refused before sending.
 */
import uqlAdapter, { parseUql } from '@/lib/atlas/adapters/uql'
import { DEFAULT_ATLAS_CONTEXT } from '@/lib/atlas/types'
import type { Param, Panel } from './model'
import { readTypeCounts } from '@/lib/arbora-api/graph'
import { resolveQuery } from './params'
import { runEgOp, runFleetCall, runNlQuery } from './query-kinds'

export type Cell = string | number | boolean | null

export interface RowSet {
  columns: string[]
  rows: Record<string, Cell>[]
}

export type QueryOutcome =
  { state: 'ok'; data: RowSet } | { state: 'empty'; note: string } | { state: 'error'; error: string }

export const PANEL_ROW_LIMIT = 500

function cell(value: unknown): Cell {
  if (value === null || value === undefined) return null
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value
  return JSON.stringify(value).slice(0, 200)
}

export async function runPanelQuery(
  panel: Pick<Panel, 'query'>,
  params: readonly Param[],
  signal: AbortSignal,
): Promise<QueryOutcome> {
  try {
    const { query: panelQuery } = panel
    if (panelQuery.kind === 'nl') {
      return await runNlQuery({ ...panelQuery, text: resolveQuery(panelQuery.text, params) }, signal)
    }
    if (panelQuery.kind === 'fleet-call') return await runFleetCall(panelQuery, signal)
    if (panelQuery.kind === 'eg-op') return await runEgOp(panelQuery, signal)
    const text = resolveQuery(panelQuery.text, params)
    const ctx = { ...DEFAULT_ATLAS_CONTEXT, limit: PANEL_ROW_LIMIT }
    const query = parseUql({ text, ctx })
    const result = await uqlAdapter.execute({ query, ctx, signal })
    if (result.degraded !== null && result.payload.length === 0) {
      return { state: 'error', error: result.degraded }
    }
    const rows = result.payload.map((row) =>
      Object.fromEntries(Object.entries(row).map(([key, value]) => [key, cell(value)])),
    )
    if (rows.length === 0) return { state: 'empty', note: 'The query returned no rows.' }
    const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))]
    return { state: 'ok', data: { columns, rows } }
  } catch (error) {
    return { state: 'error', error: error instanceof Error ? error.message : 'The query failed.' }
  }
}

/** The graph node types a panel query can read, most common first. Reads through arbora. */
export async function listNodeTypes(signal: AbortSignal): Promise<{ name: string; count: number }[]> {
  return (await readTypeCounts(signal)).map(({ type, count }) => ({ name: type, count }))
}
