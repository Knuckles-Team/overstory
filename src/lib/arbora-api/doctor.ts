/** The deployment's own checks through `ops.doctor` (OVERSTORY-API-R012.12). */
import { z } from 'zod'
import { invoke } from './invoke'

const doctorSchema = z.object({
  value: z
    .object({
      status: z.string().min(1).max(128),
      checks: z.record(z.string().min(1), z.unknown()).default({}),
    })
    .loose(),
})
export type DoctorReport = z.infer<typeof doctorSchema>['value']

export async function readDoctor(signal?: AbortSignal): Promise<DoctorReport> {
  return (await invoke('ops.doctor', {}, doctorSchema, { signal })).value
}
