/**
 * The services of the dashboard: the fleet children of `fleet.status`, and one
 * widget per service through `ecosystem.widgets.read` (OVERSTORY-API-R012.12).
 */
import { z } from 'zod'
import { operateApi } from '@/lib/operate-workspace'
import { callServed, type ServedReply } from './served'

export type WidgetValue = string | number | boolean

export interface ServiceSummary {
  id: string
  /** The connector's own title, or its server name when it states none. */
  title: string
  category: string | null
  state: string
  tools: number | null
  restarts: number | null
}

export interface ServiceWidget {
  fields: Record<string, WidgetValue>
  /** The service is down and these are the last rows arbora read. */
  degraded: boolean
  fetchedAt: string
}

/** Every connector arbora runs, sorted by title. */
export async function listServices(signal?: AbortSignal): Promise<ServiceSummary[]> {
  const status = await operateApi.status(signal)
  return Object.entries(status.value.children)
    .map(([id, child]) => ({
      id,
      title: child.title ?? id,
      category: child.category ?? null,
      state: child.state,
      tools: child.mounted_tools ?? null,
      restarts: child.restart_count ?? null,
    }))
    .sort((a, b) => a.title.localeCompare(b.title))
}

const widgetSchema = z
  .object({
    rows: z.array(z.record(z.string(), z.unknown())),
    degraded: z.boolean(),
    fetched_at: z.string(),
  })
  .loose()

function isShown(value: unknown): value is WidgetValue {
  return ['string', 'number', 'boolean'].includes(typeof value)
}

/** `{key, value}` rows are the fields; any other rows are counted, not guessed at. */
export function widgetFields(rows: Record<string, unknown>[]): Record<string, WidgetValue> {
  const keyed = rows.length > 0 && rows.every((row) => typeof row.key === 'string' && 'value' in row)
  if (!keyed) return { rows: rows.length }
  return Object.fromEntries(
    rows.flatMap((row) => (isShown(row.value) ? [[row.key as string, row.value] as const] : [])),
  )
}

export async function readServiceWidget(service: string, signal?: AbortSignal): Promise<ServedReply<ServiceWidget>> {
  const widget = service.toLowerCase().replace(/-/g, '_')
  const reply = await callServed('ecosystem.widgets.read', { widget }, widgetSchema, { signal })
  if (reply.kind !== 'ready') return reply
  const { rows, degraded, fetched_at } = reply.result
  return { kind: 'ready', result: { fields: widgetFields(rows), degraded, fetchedAt: fetched_at } }
}
