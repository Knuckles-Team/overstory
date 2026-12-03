// spec: OVERSTORY-API-R003.2.1
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ActionInventoryLintError,
  extractRegisteredActions,
  lintActionInventory,
  type ActionInventoryEntry,
  type SourceFile,
} from '@/lib/arbora-api/action-inventory'

function sourceFiles(directory: string): SourceFile[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((item) => {
    const path = join(directory, item.name)
    if (item.isDirectory()) return item.name === '__tests__' ? [] : sourceFiles(path)
    if (!/\.(ts|tsx)$/.test(item.name) || item.name.includes('.test.')) return []
    return [{ path, source: readFileSync(path, 'utf8') }]
  })
}

const registered = extractRegisteredActions(sourceFiles('src'))
const inventory = JSON.parse(readFileSync('src/lib/arbora-api/action-inventory.json', 'utf8')) as unknown[]
const schema = JSON.parse(readFileSync('src/lib/arbora-api/generated/openapi.json', 'utf8')) as {
  paths: Record<string, Record<string, { operationId?: string }>>
}
const pinned = new Set(
  Object.values(schema.paths).flatMap((methods) =>
    Object.values(methods).flatMap((operation) => (operation.operationId ? [operation.operationId] : [])),
  ),
)

describe('action inventory join', () => {
  it('finds the registered actions and joins each to one inventory entry', () => {
    expect(registered.length).toBeGreaterThan(40)
    expect(lintActionInventory(registered, inventory, pinned)).toHaveLength(registered.length)
  })

  it('rejects a registered action with no inventory entry', () => {
    const unclassified = [...registered, 'overstory.synthetic.unclassified-action']

    expect(() => lintActionInventory(unclassified, inventory, pinned)).toThrow(ActionInventoryLintError)
    expect(() => lintActionInventory(unclassified, inventory, pinned)).toThrow(
      'missing inventory entry for overstory.synthetic.unclassified-action',
    )
  })

  it('rejects an entry that no registration backs', () => {
    expect(() => lintActionInventory(registered.slice(1), inventory, pinned)).toThrow('matches no registered action')
  })

  it('rejects a generated-operation entry with no or an unpinned operation', () => {
    const entry = (operation: string | null): ActionInventoryEntry => ({
      action: registered[0],
      owner: 'synthetic',
      disposition: 'generated-operation',
      operation,
      note: 'synthetic',
    })
    const rest = (inventory as ActionInventoryEntry[]).filter((item) => item.action !== registered[0])

    expect(() => lintActionInventory(registered, [entry(null), ...rest], pinned)).toThrow(
      'must name its Arbora operation',
    )
    expect(() => lintActionInventory(registered, [entry('no.such.operation'), ...rest], pinned)).toThrow(
      'not in the pinned schema',
    )
  })

  it('rejects a duplicate entry', () => {
    expect(() => lintActionInventory(registered, [...inventory, inventory[0]], pinned)).toThrow(
      'duplicate inventory entry',
    )
  })
})
