// spec: OVERSTORY-APPS-R045
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { extractRegisteredActions, type SourceFile } from '@/lib/arbora-api/action-inventory'
import { LeafCensusLintError, lintLeafCensus, type LeafSources } from '@/lib/arbora-api/leaf-census'
import { RouteCensusError, validateRouteCensusEntry } from '@/lib/arbora-api/route-census'
import { ROUTE_REGISTRY } from '@/lib/nav-registry'

describe('route census entry validation', () => {
  it('accepts a generated-operation row that names its owning operation', () => {
    const entry = validateRouteCensusEntry({
      route: 'GET /api/ontology/classes',
      disposition: 'generated-operation',
      owning_operation: 'ontology.classes.list',
      caller: 'src/lib/arbora-api/ontology.ts',
      scope: 'ontology:read',
    })
    expect(entry.disposition).toBe('generated-operation')
  })

  it('accepts a ui-local row with no owning operation', () => {
    const entry = validateRouteCensusEntry({
      route: 'GET /favicon.ico',
      disposition: 'ui-local',
      owning_operation: null,
      caller: 'static',
      scope: null,
    })
    expect(entry.disposition).toBe('ui-local')
  })

  // spec: OVERSTORY-API-R003.1
  it('refuses a generated-operation row with no owning operation named', () => {
    expect(() =>
      validateRouteCensusEntry({
        route: 'GET /api/ontology/classes',
        disposition: 'generated-operation',
        owning_operation: null,
        caller: 'src/lib/arbora-api/ontology.ts',
        scope: 'ontology:read',
      }),
    ).toThrow(RouteCensusError)
  })

  it('refuses an unclassified disposition outright', () => {
    expect(() =>
      validateRouteCensusEntry({
        route: 'GET /api/prompts',
        disposition: 'unclassified',
        owning_operation: null,
        caller: 'unknown',
        scope: null,
      }),
    ).toThrow(RouteCensusError)
  })
})

function sourceFiles(directory: string): SourceFile[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((item) => {
    const path = join(directory, item.name)
    if (item.isDirectory()) return item.name === '__tests__' ? [] : sourceFiles(path)
    if (!/\.(ts|tsx)$/.test(item.name) || item.name.includes('.test.')) return []
    return [{ path, source: readFileSync(path, 'utf8') }]
  })
}

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as unknown[]
const requirementIds = (path: string, prefix: string) =>
  [...readFileSync(path, 'utf8').matchAll(new RegExp(`^\\| \`(${prefix}-R[\\d.]+)\``, 'gm'))].map((m) => m[1])

const sources: LeafSources = {
  routes: ROUTE_REGISTRY,
  actions: extractRegisteredActions(sourceFiles('src')),
  backendRoutes: (readJson('src/lib/arbora-api/route-census.json') as { route: string }[]).map((e) => e.route),
  knownSpecIds: new Set([
    ...requirementIds('specs/arbora-app-surface/requirements.md', 'OVERSTORY-APPS'),
    ...requirementIds('specs/arbora-api-consumer/requirements.md', 'OVERSTORY-API'),
    ...requirementIds('specs/workspace-ide/requirements.md', 'OVERSTORY-IDE'),
  ]),
}
const census = readJson('src/lib/arbora-api/leaf-census.json')
const problemsOf = (raw: unknown, over: Partial<LeafSources> = {}): readonly string[] => {
  try {
    lintLeafCensus({ ...sources, ...over }, raw)
  } catch (error) {
    if (error instanceof LeafCensusLintError) return error.problems
    throw error
  }
  return []
}

describe('leaf census', () => {
  it('every_leaf_is_classified', () => {
    expect(sources.routes.length).toBeGreaterThan(50)
    expect(problemsOf(census)).toEqual([])
    const kinds = new Set((census as { kind: string }[]).map((leaf) => leaf.kind))
    expect([...kinds].sort()).toEqual(['backend-route', 'control', 'detail', 'route', 'section', 'webmcp-action'])
  })

  it('fails a new route, control or action that no entry classifies', () => {
    const route = { id: 'x.new', path: '/x-new', section: 'chat', actions: [{ id: 'x.new.go' }] }
    const problems = problemsOf(census, {
      routes: [...sources.routes, route],
      actions: [...sources.actions, 'overstory.synthetic.new'],
      backendRoutes: [...sources.backendRoutes, 'GET /api/enhanced/new'],
    })
    expect(problems).toEqual(
      expect.arrayContaining([
        'unclassified leaf route:x.new',
        'unclassified leaf control:x.new.go',
        'unclassified leaf action:overstory.synthetic.new',
        'unclassified leaf backend:GET /api/enhanced/new',
      ]),
    )
  })

  it('fails an orphan and a duplicate leaf', () => {
    const orphan = { ...(census[1] as object), id: 'route:gone' }
    const duplicate = [...census, census[1]]
    expect(problemsOf([...census, orphan])).toContain('orphan leaf route:gone')
    expect(problemsOf(duplicate).some((p) => p.startsWith('duplicate leaf'))).toBe(true)
  })

  it('classifies dynamic detail destinations apart from top-level routes', () => {
    const detail = (census as { id: string; kind: string }[]).find(
      (leaf) => leaf.id === 'route:knowledge.object-detail',
    )
    expect(detail?.kind).toBe('detail')
  })

  it('fails an unknown spec row, a missing parent and an unregistered WebMCP action', () => {
    const [first, second, ...rest] = census as Record<string, unknown>[]
    const badSpec = [first, { ...second, spec_id: 'OVERSTORY-APPS-R9999' }, ...rest]
    expect(problemsOf(badSpec)).toContain(`leaf ${String(second.id)} names unknown spec row OVERSTORY-APPS-R9999`)
    const badParent = [first, { ...second, parent: 'section:none' }, ...rest]
    expect(problemsOf(badParent).some((p) => p.includes('names missing parent section:none'))).toBe(true)
    const badAction = [first, { ...second, webmcp: { status: 'registered', action: 'nope' } }, ...rest]
    expect(problemsOf(badAction).some((p) => p.includes('unregistered WebMCP action nope'))).toBe(true)
  })
})
