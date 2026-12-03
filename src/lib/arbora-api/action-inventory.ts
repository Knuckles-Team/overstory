/**
 * Typed model and join check for the OVERSTORY-API-R003.2.1 action inventory:
 * the checked-in record of every registered WebMCP action, its owner and one
 * disposition (generated operation, browser-local, or explicit unavailable).
 *
 * The inventory lists actions only and holds no data. The checked-in data lives
 * beside this module in `action-inventory.json`. `extractRegisteredActions`
 * reads the tool registrations out of the sources and `lintActionInventory`
 * joins them to the inventory, so a registered action with no entry fails.
 */
import { z } from 'zod'

export const ACTION_DISPOSITIONS = ['generated-operation', 'browser-local', 'explicit-unavailable'] as const
export type ActionDisposition = (typeof ACTION_DISPOSITIONS)[number]

export const actionInventoryEntrySchema = z
  .object({
    action: z.string().min(1),
    owner: z.string().min(1),
    disposition: z.enum(ACTION_DISPOSITIONS),
    operation: z.string().min(1).nullable(),
    note: z.string().min(1),
  })
  .strict()
  .superRefine((entry, context) => {
    if (entry.disposition === 'generated-operation' && entry.operation === null)
      context.addIssue({
        code: 'custom',
        message: 'a generated-operation action must name its Arbora operation',
        path: ['operation'],
      })
    if (entry.disposition !== 'generated-operation' && entry.operation !== null)
      context.addIssue({
        code: 'custom',
        message: 'only a generated-operation action may name an operation',
        path: ['operation'],
      })
  })

export type ActionInventoryEntry = z.infer<typeof actionInventoryEntrySchema>

export interface SourceFile {
  readonly path: string
  readonly source: string
}

const MAKE_TOOL_LITERAL = /makeTool\(\{\s*name:\s*'([^']+)'/g
const MAKE_TOOL_PREFIXED = /makeTool\(\{\s*name:\s*`\$\{([A-Z_]+)\}([^`$]+)`/g
const APP_TOOL = /(?<!function )\b(?:localTool|cityTool|cityAction)\(\s*'([^']+)'/g
const APP_WEBMCP_PATH = /^src\/apps\/([^/]+)\/webmcp\.ts$/
const APP_TOOL_NAMESPACE = 'overstory.apps'

function constantValue(source: string, name: string): string | null {
  const match = new RegExp(`const ${name}\\s*=\\s*'([^']+)'`).exec(source)
  return match ? match[1] : null
}

/** Extract the WebMCP action names the given sources register. */
export function extractRegisteredActions(files: readonly SourceFile[]): string[] {
  const names = new Set<string>()
  for (const { path, source } of files) {
    for (const match of source.matchAll(MAKE_TOOL_LITERAL)) names.add(match[1])
    for (const match of source.matchAll(MAKE_TOOL_PREFIXED)) {
      const prefix = constantValue(source, match[1])
      if (prefix !== null) names.add(`${prefix}${match[2]}`)
    }
    const app = APP_WEBMCP_PATH.exec(path)
    if (app) for (const match of source.matchAll(APP_TOOL)) names.add(`${APP_TOOL_NAMESPACE}.${app[1]}.${match[1]}`)
  }
  return [...names].sort()
}

export class ActionInventoryLintError extends Error {
  readonly problems: readonly string[]

  constructor(problems: readonly string[]) {
    super(`action inventory lint failed:\n${problems.map((problem) => `- ${problem}`).join('\n')}`)
    this.name = 'ActionInventoryLintError'
    this.problems = problems
  }
}

/**
 * Join the registered actions to the inventory. Rejects a registered action with
 * no entry, an entry for an action nothing registers, a duplicate entry, a
 * malformed entry, and a generated-operation entry whose operation is not in
 * the pinned Arbora schema.
 */
export function lintActionInventory(
  registered: readonly string[],
  rawEntries: readonly unknown[],
  pinnedOperations: ReadonlySet<string>,
): ActionInventoryEntry[] {
  const problems: string[] = []
  const entries: ActionInventoryEntry[] = []
  const byAction = new Map<string, ActionInventoryEntry>()
  for (const raw of rawEntries) {
    const parsed = actionInventoryEntrySchema.safeParse(raw)
    if (!parsed.success) {
      problems.push(`invalid inventory entry: ${parsed.error.issues.map((issue) => issue.message).join('; ')}`)
      continue
    }
    const entry = parsed.data
    if (byAction.has(entry.action)) problems.push(`duplicate inventory entry ${entry.action}`)
    byAction.set(entry.action, entry)
    entries.push(entry)
    if (entry.operation !== null && !pinnedOperations.has(entry.operation))
      problems.push(`inventory entry ${entry.action} names ${entry.operation}, which is not in the pinned schema`)
  }
  const known = new Set(registered)
  for (const action of registered) if (!byAction.has(action)) problems.push(`missing inventory entry for ${action}`)
  for (const action of byAction.keys())
    if (!known.has(action)) problems.push(`inventory entry ${action} matches no registered action`)
  if (problems.length > 0) throw new ActionInventoryLintError(problems)
  return entries
}
