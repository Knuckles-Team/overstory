/**
 * Browser adapter for the Arbora preference operations (`preferences.get`,
 * `preferences.set`). The record is one JSON object per principal that
 * Arbora keeps in the engine; the browser keeps no copy of another user's.
 */
import { z } from 'zod'
import { invoke } from './invoke'

const readSchema = z.object({
  value: z.object({ found: z.boolean(), value: z.record(z.string(), z.unknown()), version: z.number().int().min(0) }),
})
const writeSchema = z.object({ value: z.object({ swapped: z.boolean(), version: z.number().int().min(0) }) })

export interface PreferenceRecord {
  found: boolean
  value: Record<string, unknown>
  version: number
}

/** Read the signed-in principal's saved preferences with their version. */
export async function readPreferences(signal?: AbortSignal): Promise<PreferenceRecord> {
  return (await invoke('preferences.get', {}, readSchema, { signal })).value
}

/** Save the whole record, compare-and-set at `expectedVersion`. Returns false on a lost race. */
export async function savePreferences(value: Record<string, unknown>, expectedVersion: number): Promise<boolean> {
  const result = await invoke('preferences.set', { value, expected_version: expectedVersion }, writeSchema, {
    idempotencyKey: crypto.randomUUID(),
  })
  return result.value.swapped
}
