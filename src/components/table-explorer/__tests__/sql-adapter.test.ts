// spec: OVERSTORY-API-R012.15
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Refusal } from '@/__tests__/graph-ops'
import { catalogAnswer, sqlFetch, type SqlAnswer } from '@/__tests__/sql-ops'
import sqlAdapter, { compileSql } from '@/lib/atlas/adapters/sql'
import { DEFAULT_ATLAS_CONTEXT, EMPTY_FILTER_SET, type FilterSet } from '@/lib/atlas/types'

const ctx = DEFAULT_ATLAS_CONTEXT
const signal = new AbortController().signal

function stubSql(answer: (query: string) => SqlAnswer): void {
  vi.stubGlobal('fetch', sqlFetch(answer))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('capability declarations are structurally honest', () => {
  it('promises only what it implements', () => {
    const capabilities = sqlAdapter.capabilities()
    expect(capabilities.graphProjection).toBe(sqlAdapter.toGraph !== undefined)
    expect(capabilities.rawQuery).toBe(sqlAdapter.parse !== undefined)
    expect(capabilities.pivots).toBe(sqlAdapter.pivots !== undefined)
    expect(capabilities.live).toBe(sqlAdapter.live !== undefined)
    expect(capabilities.filters.length).toBeGreaterThan(0)
  })
})

describe('compileSql', () => {
  it('builds a catalog-listing SELECT with no filters', () => {
    const query = compileSql({ filters: EMPTY_FILTER_SET, ctx })
    expect(query.text).toContain('FROM information_schema.tables')
    expect(query.text).not.toContain('WHERE')
    expect(query.text).toContain('ORDER BY table_schema, table_name')
  })

  it('pushes an eq clause down into WHERE, safely quoted', () => {
    const filters: FilterSet = {
      ...EMPTY_FILTER_SET,
      clauses: [{ id: 'c1', field: 'table_schema', op: 'eq', value: "o'brien" }],
    }
    const query = compileSql({ filters, ctx })
    expect(query.text).toContain("table_schema = 'o''brien'")
  })

  it('pushes free-text search into a literal match across table_name/table_schema', () => {
    const filters: FilterSet = { ...EMPTY_FILTER_SET, search: 'widget' }
    const query = compileSql({ filters, ctx })
    expect(query.text).toContain("lower(table_name) LIKE lower('%widget%')")
  })

  it('ignores a clause on a field the catalog-listing query does not recognize', () => {
    const filters: FilterSet = {
      ...EMPTY_FILTER_SET,
      clauses: [{ id: 'c1', field: 'col:owner_id', op: 'eq', value: '1' }],
    }
    const query = compileSql({ filters, ctx })
    expect(query.text).not.toContain('owner_id')
  })
})

describe('introspect', () => {
  it('gives a schema, table and column tree with a query for each table', async () => {
    stubSql(catalogAnswer)
    const tree = await sqlAdapter.introspect({ ctx, signal })
    expect(tree.unavailable).toBe(false)
    expect(tree.roots[0].label).toBe('public')
    const table = tree.roots[0].children?.[1]
    expect(table?.label).toBe('public.widgets')
    expect(table?.seedQuery).toBe('SELECT * FROM "public"."widgets" LIMIT 500')
    expect(table?.children?.map((c) => c.label)).toEqual(['id', 'owner_id', 'title'])
  })

  it('shows the reason of a refusal', async () => {
    stubSql(() => new Refusal(403, 'no catalog for you'))
    const tree = await sqlAdapter.introspect({ ctx, signal })
    expect(tree).toMatchObject({ unavailable: true, note: 'no catalog for you', roots: [] })
  })
})

describe('execute', () => {
  it('runs the text of the person and shapes the rows', async () => {
    stubSql(() => [{ id: '1', owner_id: '2', title: 'a' }])
    const result = await sqlAdapter.execute({ query: { text: 'SELECT * FROM widgets' }, ctx, signal })
    expect(result).toMatchObject({ shape: 'rows', degraded: null, payload: [{ id: '1', owner_id: '2', title: 'a' }] })
  })

  it('shows why arbora refused a text that is no read', async () => {
    stubSql(() => new Refusal(400, 'DELETE is not a read'))
    const result = await sqlAdapter.execute({ query: { text: 'DELETE FROM widgets' }, ctx, signal })
    expect(result).toMatchObject({ shape: 'empty', degraded: 'DELETE is not a read' })
  })
})

describe('toRows / toGraph', () => {
  const rows = [
    { id: '1', owner_id: '9', title: 'a' },
    { id: '2', owner_id: '9', title: 'b' },
    { id: '9', owner_id: null, title: 'owner' },
  ]
  const result = {
    adapterId: 'sql',
    shape: 'rows' as const,
    payload: rows,
    stats: { elapsedMs: 1, rowCount: rows.length, truncated: false },
    degraded: null,
    sources: [],
  }

  it('toRows infers columns from the first row', () => {
    const rowSet = sqlAdapter.toRows(result)
    expect(rowSet.columns.map((c) => c.key)).toEqual(['id', 'owner_id', 'title'])
    expect(rowSet.rows).toHaveLength(3)
  })

  it('toGraph projects rows as nodes and links "*_id" columns to matching row keys', () => {
    const projection = sqlAdapter.toGraph?.(result)
    expect(projection?.nodes).toHaveLength(3)
    expect(projection?.edges.some((e) => e.source === '1' && e.target === '9' && e.type === 'owner_id')).toBe(true)
  })
})

describe('pivots', () => {
  it('offers a same-adapter refinement for a recognized catalog-listing field', () => {
    const offers = sqlAdapter.pivots?.({
      selection: { kind: 'row', id: 'r1', label: 'public', type: 'table_schema', data: { table_schema: 'public' } },
      result: {
        adapterId: 'sql',
        shape: 'rows',
        payload: [],
        stats: { elapsedMs: 1, rowCount: 0, truncated: false },
        degraded: null,
        sources: [],
      },
    })
    expect(offers?.[0]?.targetAdapterId).toBe('sql')
    expect(offers?.[0]?.filters.clauses[0]).toMatchObject({ field: 'table_schema', op: 'eq', value: 'public' })
  })

  it('offers nothing for an unrecognized field', () => {
    const offers = sqlAdapter.pivots?.({
      selection: { kind: 'cell', id: 'c1', label: 'x', type: 'col:owner_id', data: {} },
      result: {
        adapterId: 'sql',
        shape: 'rows',
        payload: [],
        stats: { elapsedMs: 1, rowCount: 0, truncated: false },
        degraded: null,
        sources: [],
      },
    })
    expect(offers).toEqual([])
  })
})
