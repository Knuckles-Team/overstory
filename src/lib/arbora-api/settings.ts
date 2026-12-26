/**
 * Browser adapter for the Arbora settings reader (`ops.config`). Arbora masks
 * secret and free-content values before they leave the server; this adapter
 * only reads what it is given.
 */
import { z } from 'zod'
import { callServed, type ServedReply } from './served'

const settingSchema = z.object({
  key: z.string(),
  type: z.string().nullish(),
  description: z.string().nullish(),
  default: z.unknown(),
  current: z.unknown(),
  secret: z.boolean().default(false),
  restart_required: z.boolean().default(false),
  set_on_host: z.boolean().optional(),
})
const schemaReply = z.object({ value: z.object({ settings: z.array(settingSchema) }) })
const groupsReply = z.object({ value: z.object({ groups: z.record(z.string(), z.array(z.string())) }) })

export type Setting = z.infer<typeof settingSchema>
export interface Settings {
  settings: Setting[]
  /** Section name to setting keys. */
  groups: Record<string, string[]>
}

export async function readSettings(signal?: AbortSignal): Promise<ServedReply<Settings>> {
  const [schema, groups] = await Promise.all([
    callServed('ops.config', { view: 'schema' }, schemaReply, { signal }),
    callServed('ops.config', { view: 'groups' }, groupsReply, { signal }),
  ])
  if (schema.kind !== 'ready') return schema
  if (groups.kind !== 'ready') return groups
  return { kind: 'ready', result: { settings: schema.result.value.settings, groups: groups.result.value.groups } }
}
