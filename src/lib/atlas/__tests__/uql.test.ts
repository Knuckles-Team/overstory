import { afterEach, describe, expect, it, vi } from 'vitest'

import uqlAdapter, { compileUql, parseUql, UqlCompileError, UqlSafetyError } from '../adapters/uql'
import { createClause } from '../filters'
import { DEFAULT_ATLAS_CONTEXT, EMPTY_FILTER_SET, type FilterSet } from '../types'

const invoke = vi.hoisted(() => vi.fn())
vi.mock('@/lib/arbora-api/invoke', async (original) => ({ ...(await original<object>()), invoke }))

const signal = new AbortController().signal

function query(text: string, ctx = DEFAULT_ATLAS_CONTEXT) {
  return parseUql({ text, ctx })
}

afterEach(() => {
  invoke.mockReset()
})

describe('UQL Atlas adapter', () => {
  it('declares the native UQL capabilities it implements', () => {
    const capabilities = uqlAdapter.capabilities()
    expect(capabilities.filters).toEqual(['eq', 'gt', 'lt'])
    expect(capabilities.rawQuery).toBe(uqlAdapter.parse !== undefined)
    expect(capabilities.rawQueryLanguage).toBe('uql')
    expect(capabilities.graphProjection).toBe(uqlAdapter.toGraph !== undefined)
    expect(capabilities.pivots).toBe(false)
    expect(capabilities.live).toBe(false)
  })

  it('compiles filters to native UQL and clamps the terminal limit', () => {
    const filters: FilterSet = {
      ...EMPTY_FILTER_SET,
      search: "graph's",
      clauses: [createClause('score', 'gt', 0.5), createClause('kind', 'eq', 'Tool')],
      limit: 99,
    }
    const compiled = compileUql({
      filters,
      ctx: {
        ...DEFAULT_ATLAS_CONTEXT,
        graph: '__commons__',
        limit: 12,
        options: { uqlLabel: 'Entity' },
      },
    })
    expect(compiled).toEqual({
      text: "MATCH (:Entity) |> WHERE score > 0.5 AND kind = 'Tool' |> TEXT 'graph''s' |> LIMIT 12",
      graph: '__commons__',
      limit: 12,
    })
    expect(compiled.text).not.toMatch(/\b(?:SELECT|RETURN)\b/i)
  })

  it('rejects filters that have no native UQL equivalent', () => {
    expect(() =>
      compileUql({
        filters: { ...EMPTY_FILTER_SET, clauses: [createClause('name', 'contains', 'api')] },
        ctx: DEFAULT_ATLAS_CONTEXT,
      }),
    ).toThrow(UqlCompileError)
    expect(() =>
      compileUql({
        filters: {
          ...EMPTY_FILTER_SET,
          combinator: 'or',
          clauses: [createClause('kind', 'eq', 'A'), createClause('kind', 'eq', 'B')],
        },
        ctx: DEFAULT_ATLAS_CONTEXT,
      }),
    ).toThrow(/conjunctions only/)
    expect(() =>
      compileUql({
        filters: { ...EMPTY_FILTER_SET, sort: { field: 'score', direction: 'desc' } },
        ctx: DEFAULT_ATLAS_CONTEXT,
      }),
    ).toThrow(/RANK/)
  })

  it('retains native source text and accepts native REASON and FOREIGN stages', () => {
    const raw = '  MATCH (:Entity) |> FOREIGN "postgres" |> LIMIT 3  '
    expect(query(raw)).toEqual({ text: raw, graph: null, limit: 3 })
    expect(query('MATCH (:Service) |> REASON Mammal |> LIMIT 1').limit).toBe(1)
    expect(query('MATCH (:Service) |> TEXT "api" |> LIMIT 2').limit).toBe(2)
    expect(() => query('FOREIGN "postgres" |> LIMIT 1')).toThrow(/native MATCH source/)
  })

  it('enforces the inclusive 1..1000 LIMIT contract', () => {
    expect(() => query('MATCH (:Entity) |> LIMIT 0')).toThrow(/at least 1/)
    expect(
      query('MATCH (:Entity) |> LIMIT 1000', {
        ...DEFAULT_ATLAS_CONTEXT,
        limit: 1000,
      }).limit,
    ).toBe(1000)
    expect(() =>
      query('MATCH (:Entity) |> LIMIT 1001', {
        ...DEFAULT_ATLAS_CONTEXT,
        limit: 1000,
      }),
    ).toThrow(/exceeds the active cap/)
  })

  it('rejects unsafe or unbounded console text before transport', async () => {
    expect(() =>
      parseUql({
        text: 'MATCH (:Entity) |> DELETE x |> LIMIT 1',
        ctx: DEFAULT_ATLAS_CONTEXT,
      }),
    ).toThrow(UqlSafetyError)
    expect(() => parseUql({ text: 'MATCH (:Entity) |> LOAD "file" |> LIMIT 1', ctx: DEFAULT_ATLAS_CONTEXT })).toThrow(
      UqlSafetyError,
    )
    expect(() => parseUql({ text: 'MATCH (:SET) |> LIMIT 1', ctx: DEFAULT_ATLAS_CONTEXT })).toThrow(UqlSafetyError)
    expect(() => parseUql({ text: 'MATCH (:Entity) SET x = 1 |> LIMIT 1', ctx: DEFAULT_ATLAS_CONTEXT })).toThrow(
      UqlSafetyError,
    )
    expect(() =>
      parseUql({ text: "MATCH (:Entity) |> TEXT 'DELETE' |> LIMIT 1", ctx: DEFAULT_ATLAS_CONTEXT }),
    ).not.toThrow()
    expect(() => parseUql({ text: 'MATCH (:Entity) |> LIMIT 501', ctx: DEFAULT_ATLAS_CONTEXT })).toThrow(
      /exceeds the active cap/,
    )
    const result = await uqlAdapter.execute({
      query: { text: 'MATCH (:Entity)', graph: null, limit: 0 },
      ctx: DEFAULT_ATLAS_CONTEXT,
      signal,
    })
    expect(result.degraded).toContain('terminal literal LIMIT')
    expect(invoke).not.toHaveBeenCalled()
  })

  it('sends the text unchanged and shows the rows of the engine', async () => {
    invoke.mockResolvedValue({
      Rows: { columns: ['bm25'], rows: [{ id: 'n1', score: 0.9, channels: [2], provenance: { name: 'one' } }] },
    })
    const text = "MATCH (:Entity) |> TEXT 'one' |> LIMIT 1 |> RETURN name, bm25"
    const result = await uqlAdapter.execute({ query: query(text), ctx: DEFAULT_ATLAS_CONTEXT, signal })
    expect(invoke.mock.calls[0].slice(0, 2)).toEqual(['query.uql', { text, params: {} }])
    expect(result.degraded).toBeNull()
    expect(uqlAdapter.toRows(result).rows).toEqual([{ id: 'n1', score: 0.9, name: 'one', bm25: 2 }])
    const projection = uqlAdapter.toGraph?.(result)
    expect(projection?.nodes).toHaveLength(1)
    expect(projection?.note).toContain('unconnected')
  })

  it('shows a refusal as a refusal, not as an empty graph', async () => {
    invoke.mockRejectedValue(new Error('FOREIGN source unavailable'))
    const request = { query: query('MATCH (:Entity) |> LIMIT 1'), ctx: DEFAULT_ATLAS_CONTEXT, signal }
    expect((await uqlAdapter.execute(request)).degraded).toBe('FOREIGN source unavailable')
    expect(await uqlAdapter.introspect(request)).toMatchObject({
      unavailable: true,
      note: 'FOREIGN source unavailable',
    })
  })

  it('offers a query for each node type that UQL can name', async () => {
    invoke.mockResolvedValue({
      Rows: {
        columns: ['count'],
        rows: [
          { id: 'Doc', channels: [7] },
          { id: 'a b', channels: [1] },
        ],
      },
    })
    const tree = await uqlAdapter.introspect({ ctx: DEFAULT_ATLAS_CONTEXT, signal })
    expect(tree.roots[0].children?.map((node) => node.seedQuery)).toEqual(['MATCH (:Doc) |> LIMIT 200', undefined])
  })

  it('keeps a stage after the limit out, except the fields a row carries', () => {
    expect(() => query('MATCH (:Entity) |> LIMIT 1 |> TRAVERSE -[*]->')).toThrow(UqlSafetyError)
    expect(() => query('MATCH (:Entity) |> LIMIT 1 |> RETURN name |> LIMIT 9')).toThrow(UqlSafetyError)
    expect(query('EDGES |> LIMIT 1 WITH KNOWLEDGE').limit).toBe(1)
  })
})
