// spec: OVERSTORY-IDE-R001.6
import { z } from 'zod'

/**
 * The served record as the page reads it. The editor validates the closed record itself; the page only needs the
 * identifier and shows any other missing fact as not available.
 */
export interface PickedWorkspace {
  id: string
  repository?: string
  branch?: string
  location?: string
  state?: string
  trust?: string
}
export const PickedWorkspaceSchema: z.ZodType<PickedWorkspace> = z.looseObject({
  id: z.string(),
  repository: z.string().optional(),
  branch: z.string().optional(),
  location: z.string().optional(),
  state: z.string().optional(),
  trust: z.string().optional(),
})
