/**
 * Typed model and join check for the OVERSTORY-APPS-R045 leaf census: the checked-in record of every
 * registered route, detail destination, route control, WebMCP action and backend route. Each leaf binds
 * a stable ID, its parent, its component, its role, its manual interaction, its WebMCP action, its
 * operation or local disposition, its spec row and its evidence class.
 *
 * The census derives its key set from the existing owners. `ROUTE_REGISTRY` owns destinations and
 * controls, `action-inventory.json` owns WebMCP actions and `route-census.json` owns backend routes.
 * `lintLeafCensus` fails an unclassified leaf, an orphan, a duplicate and a malformed entry.
 */
import { z } from 'zod'

export const LEAF_KINDS = ['section', 'route', 'detail', 'control', 'webmcp-action', 'backend-route'] as const
export const EVIDENCE_CLASSES = ['source', 'fixture', 'served', 'unavailable'] as const
export const WEBMCP_STATUSES = ['navigation', 'registered', 'not-registered', 'not-applicable'] as const

export const leafEntrySchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum(LEAF_KINDS),
    parent: z.string().min(1).nullable(),
    component: z.string().min(1),
    role: z.enum(['reader', 'user', 'maintainer', 'admin']).nullable(),
    manual: z.string().min(1),
    webmcp: z.object({ status: z.enum(WEBMCP_STATUSES), action: z.string().min(1).nullable() }).strict(),
    operation: z.string().min(1).nullable(),
    disposition: z.string().min(1),
    spec_id: z.string().regex(/^OVERSTORY-[A-Z]+-R\d+(\.\d+)*$/),
    evidence: z.enum(EVIDENCE_CLASSES),
  })
  .strict()
  .superRefine((leaf, context) => {
    if (leaf.webmcp.status === 'not-registered' && leaf.webmcp.action !== null)
      context.addIssue({ code: 'custom', message: 'a leaf with no registered action names none', path: ['webmcp'] })
    if (['navigation', 'registered'].includes(leaf.webmcp.status) && leaf.webmcp.action === null)
      context.addIssue({ code: 'custom', message: 'a registered leaf names its action', path: ['webmcp'] })
    if (['route', 'detail', 'control'].includes(leaf.kind) && leaf.parent === null)
      context.addIssue({ code: 'custom', message: 'a route, detail or control has a parent', path: ['parent'] })
  })
export type LeafEntry = z.infer<typeof leafEntrySchema>

export interface LeafSources {
  readonly routes: readonly { id: string; path: string; section: string; actions: readonly { id: string }[] }[]
  readonly actions: readonly string[]
  readonly backendRoutes: readonly string[]
  /** Spec IDs that exist in the owning requirement tables. */
  readonly knownSpecIds: ReadonlySet<string>
}

export const sectionLeafId = (section: string): string => `section:${section}`
export const routeLeafId = (id: string): string => `route:${id}`
export const controlLeafId = (id: string): string => `control:${id}`
export const actionLeafId = (name: string): string => `action:${name}`
export const backendLeafId = (route: string): string => `backend:${route}`

/** The leaf IDs the owners declare today. */
export function expectedLeafIds(sources: LeafSources): Map<string, { parent: string | null; kind: string }> {
  const expected = new Map<string, { parent: string | null; kind: string }>()
  for (const route of sources.routes) {
    expected.set(sectionLeafId(route.section), { parent: null, kind: 'section' })
    expected.set(routeLeafId(route.id), {
      parent: sectionLeafId(route.section),
      kind: route.path.includes(':') ? 'detail' : 'route',
    })
    for (const action of route.actions)
      expected.set(controlLeafId(action.id), { parent: routeLeafId(route.id), kind: 'control' })
  }
  for (const action of sources.actions) expected.set(actionLeafId(action), { parent: null, kind: 'webmcp-action' })
  for (const route of sources.backendRoutes)
    expected.set(backendLeafId(route), { parent: null, kind: 'backend-route' })
  return expected
}

export class LeafCensusLintError extends Error {
  readonly problems: readonly string[]

  constructor(problems: readonly string[]) {
    super(`leaf census lint failed:\n${problems.map((problem) => `- ${problem}`).join('\n')}`)
    this.name = 'LeafCensusLintError'
    this.problems = problems
  }
}

function parseLeaves(raw: readonly unknown[]): { leaves: Map<string, LeafEntry>; problems: string[] } {
  const leaves = new Map<string, LeafEntry>()
  const problems: string[] = []
  for (const value of raw) {
    const parsed = leafEntrySchema.safeParse(value)
    if (!parsed.success) {
      problems.push(`invalid leaf entry: ${parsed.error.issues.map((issue) => issue.message).join('; ')}`)
      continue
    }
    if (leaves.has(parsed.data.id)) problems.push(`duplicate leaf ${parsed.data.id}`)
    leaves.set(parsed.data.id, parsed.data)
  }
  return { leaves, problems }
}

/** Join the census to the owners. An action leaf with an unregistered WebMCP name is also a problem. */
export function lintLeafCensus(sources: LeafSources, raw: unknown): LeafEntry[] {
  if (!Array.isArray(raw)) throw new LeafCensusLintError(['leaf census data must be an array'])
  const { leaves, problems } = parseLeaves(raw)
  const expected = expectedLeafIds(sources)
  for (const [id, want] of expected) {
    const leaf = leaves.get(id)
    if (!leaf) problems.push(`unclassified leaf ${id}`)
    else if (leaf.kind !== want.kind) problems.push(`leaf ${id} is a ${leaf.kind}, the owner says ${want.kind}`)
    else if (leaf.parent !== want.parent)
      problems.push(`leaf ${id} has parent ${String(leaf.parent)}, expected ${String(want.parent)}`)
  }
  for (const [id, leaf] of leaves) {
    if (!expected.has(id)) problems.push(`orphan leaf ${id}`)
    if (leaf.parent !== null && !leaves.has(leaf.parent))
      problems.push(`leaf ${id} names missing parent ${leaf.parent}`)
    if (!sources.knownSpecIds.has(leaf.spec_id)) problems.push(`leaf ${id} names unknown spec row ${leaf.spec_id}`)
    if (leaf.webmcp.action !== null && !sources.actions.includes(leaf.webmcp.action))
      problems.push(`leaf ${id} names unregistered WebMCP action ${leaf.webmcp.action}`)
  }
  if (problems.length > 0) throw new LeafCensusLintError(problems)
  return [...leaves.values()]
}
