// spec: OVERSTORY-API-R012.13
import { afterEach, describe, expect, it, vi } from 'vitest'

import propertyGraph from '../adapters/property-graph'
import { compilePropertyGraph, PropertyGraphQueryError, rewriteCypher } from '../adapters/property-graph-query'
import { createClause } from '../filters'
import { DEFAULT_ATLAS_CONTEXT as ctx, EMPTY_FILTER_SET, type FilterSet } from '../types'

const invoke = vi.hoisted(() => vi.fn())
vi.mock('@/lib/arbora-api/invoke', async (original) => ({ ...(await original<object>()), invoke }))

const signal = new AbortController().signal
const compiled = (filters: Partial<FilterSet>) =>
  compilePropertyGraph({ filters: { ...EMPTY_FILTER_SET, ...filters }, ctx })
const uqlRows = (rows: object[], columns: string[] = []) => ({ Rows: { columns, rows, warnings: [] } })

afterEach(() => invoke.mockReset())

describe('property graph queries', () => {
  it('a search text matches literally', () => {
    const text = `50%_a\\b'c`
    const query = compiled({ clauses: [createClause('name', 'contains', text)] })
    expect(query.language).toBe('sql')
    expect(query.text).toContain(`lower(name) LIKE lower('%50\\%\\_a\\\\b''c%') ESCAPE '\\'`)
    expect(compiled({ search: "o'b" }).text).toContain(`lower(node_type) LIKE lower('%o''b%') ESCAPE '\\'`)
  })

  it('sends filters and sorting as UQL', () => {
    const query = compiled({
      clauses: [createClause('type', 'neq', 'Doc'), createClause('name', 'eq', "O'Brien")],
      combinator: 'or',
      sort: { field: 'name', direction: 'desc' },
      limit: 25,
    })
    expect(query).toEqual({
      language: 'uql',
      limit: 25,
      text:
        "MATCH ()\n|> WHERE node_type != 'Doc' OR name = 'O''Brien'\n|> ORDER BY name DESC\n" +
        '|> LIMIT 25\n|> RETURN name, node_type',
    })
    expect(compiled({ sort: { field: 'id', direction: 'asc' } }).language).toBe('sql')
  })

  it('refuses a field or an operator it cannot send', () => {
    expect(() => compiled({ clauses: [createClause('created_at', 'eq', 'x')] })).toThrow(PropertyGraphQueryError)
    expect(() => compiled({ clauses: [createClause('name', 'gt', 1)] })).toThrow(/no filter operator/)
  })

  it('a saved Cypher query is shown with its UQL text and never runs', async () => {
    const saved = `MATCH (n:Doc) WHERE n.name = 'O\\'Brien' RETURN n.id AS id, n.name ORDER BY n.name DESC LIMIT 10`
    const uql =
      "MATCH () |> WHERE node_type = 'Doc' AND name = 'O''Brien' |> ORDER BY name DESC |> LIMIT 10 |> RETURN name, node_type"
    expect(rewriteCypher(saved).uql).toBe(uql)
    expect(() => propertyGraph.parse?.({ text: saved, ctx })).toThrow(uql)
    const found = await propertyGraph.execute({ query: { language: 'uql', text: saved, limit: 10 }, ctx, signal })
    expect(found.degraded).toContain(uql)
    expect(invoke).not.toHaveBeenCalled()
  })

  it.each([
    'MATCH (n)-[r]->(m) RETURN n, m LIMIT 5',
    'MATCH (n) RETURN n.secret LIMIT 5',
    'MATCH (n) DETACH DELETE n RETURN n LIMIT 1',
    'MATCH (n) RETURN n',
  ])('says of "%s" that it must be written anew', (text) => {
    expect(rewriteCypher(text)).toEqual({ uql: null, note: expect.stringContaining('write it anew') })
    expect(() => propertyGraph.parse?.({ text, ctx })).toThrow(/Cypher query/)
  })

  it('compiled and offered texts are accepted by its own console', () => {
    const texts = [
      compiled({}).text,
      compiled({ search: 'delete ; limit 3' }).text,
      'EDGES :CITES WHERE since > 1 |> LIMIT 50',
      ...(
        propertyGraph.pivots?.({
          selection: { kind: 'node', id: "d'1", label: 'one', type: 'Doc', data: {} },
          result: {
            adapterId: 'x',
            shape: 'empty',
            payload: [],
            stats: { elapsedMs: 0, rowCount: 0, truncated: false },
            degraded: null,
            sources: [],
          },
        }) ?? []
      ).map((pivot) => pivot.seedQuery ?? ''),
    ]
    expect(texts).toHaveLength(6)
    for (const text of texts) expect(propertyGraph.parse?.({ text, ctx }).text).toBe(text)
  })

  it('reads the engine rows and shows why a read was refused', async () => {
    invoke.mockResolvedValueOnce(
      uqlRows(
        [{ id: 'd1', channels: [null, null], provenance: { name: 'Alpha', node_type: 'Doc' } }],
        ['name', 'node_type'],
      ),
    )
    const found = await propertyGraph.execute({ query: compiled({}), ctx, signal })
    expect(invoke.mock.calls[0].slice(0, 2)).toEqual(['query.uql', { text: compiled({}).text, params: {} }])
    expect(found.payload).toEqual([{ id: 'd1', name: 'Alpha', type: 'Doc' }])

    invoke.mockResolvedValueOnce({ columns: ['id', 'name', 'node_type'], rows: [['d1', 'Alpha', 'Doc']] })
    const sql = await propertyGraph.execute({ query: compiled({ search: 'alp' }), ctx, signal })
    expect(invoke.mock.calls[1][0]).toBe('query.sql')
    expect(sql.payload).toEqual(found.payload)

    invoke.mockRejectedValueOnce(new Error('no right'))
    const refused = await propertyGraph.execute({ query: compiled({}), ctx, signal })
    expect(refused).toMatchObject({ shape: 'empty', degraded: 'no right' })
  })

  it('shows type counts, and relationships of an EDGES query', async () => {
    invoke.mockResolvedValueOnce(uqlRows([{ id: 'Doc', channels: [7], provenance: { type: 'Doc' } }], ['count']))
    const tree = await propertyGraph.introspect({ ctx, signal })
    expect(tree.roots[0].children?.[0]).toMatchObject({ label: 'Doc', count: 7 })

    invoke.mockResolvedValueOnce(
      uqlRows([{ id: 'e1', provenance: { source: 'd1', target: 'd2', rel: 'CITES', since: '3' } }]),
    )
    const query = { language: 'uql' as const, text: 'EDGES |> LIMIT 5', limit: 5 }
    const edges = await propertyGraph.execute({ query, ctx, signal })
    expect(propertyGraph.toGraph?.(edges)).toMatchObject({
      nodes: [{ id: 'd1' }, { id: 'd2' }],
      edges: [{ source: 'd1', target: 'd2', type: 'CITES' }],
    })
    expect(propertyGraph.toRows(edges).rows[0]).toMatchObject({ since: '3' })
  })
})
