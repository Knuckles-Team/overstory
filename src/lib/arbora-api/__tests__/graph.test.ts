import { beforeEach, describe, expect, it, vi } from 'vitest'

import { graphFetch, Refusal, type GraphRead } from '@/__tests__/graph-ops'
import { instantMs, readClosedGraph, readNodes, readTotals } from '../graph'

const invoke = vi.hoisted(() => vi.fn())
vi.mock('../invoke', async (original) => {
  const actual = await original<typeof import('../invoke')>()
  invoke.mockImplementation(actual.invoke)
  return { ...actual, invoke }
})

const serve = (answers: Partial<Record<GraphRead['kind'], unknown>>) => {
  global.fetch = vi.fn(graphFetch(({ kind }) => answers[kind] ?? []))
}

describe('graph reads (OVERSTORY-API-R012.13)', () => {
  beforeEach(() => {
    invoke.mockClear()
  })

  it('asks for one type with its name as quoted text', async () => {
    serve({ nodes: [{ id: 'n', labels: ['Doc'], properties: { name: 'one' } }] })
    expect(await readNodes("O'Doc", undefined, 5)).toEqual([{ id: 'n', labels: ['Doc'], properties: { name: 'one' } }])
    const sent = invoke.mock.calls[0][1] as { text: string }
    expect(sent.text).toBe("MATCH () |> WHERE node_type = 'O''Doc' |> LIMIT 5 WITH KNOWLEDGE")
  })

  it('fetches the ends of an edge that the sample does not hold, and drops an edge whose end is withheld', async () => {
    invoke.mockImplementationOnce(() =>
      Promise.resolve({
        Rows: {
          columns: [],
          rows: [
            { id: 'a|b|0', provenance: { source: 'a', target: 'b', rel: 'R' } },
            { id: 'a|x|0', provenance: { source: 'a', target: 'x', rel: 'R' } },
          ],
        },
      }),
    )
    invoke.mockImplementationOnce(() =>
      Promise.resolve({ Rows: { columns: [], rows: [{ id: 'a' }, { id: 'alone' }] } }),
    )
    invoke.mockImplementationOnce(() =>
      Promise.resolve({ columns: ['id', 'name', 'node_type'], rows: [['b', 'Bee', 'Doc']], warnings: [] }),
    )
    const graph = await readClosedGraph(false)
    expect(graph.nodes.map((node) => node.id)).toEqual(['a', 'b'])
    expect(graph.edges.map((edge) => edge.target)).toEqual(['b'])
    expect((invoke.mock.calls[2][1] as { query: string }).query).toContain("IN ('b', 'x')")
  })

  it('gives no zero when the totals are refused or absent', async () => {
    serve({ totals: new Refusal(403) })
    await expect(readTotals()).rejects.toThrow()
    serve({ totals: { nodes: null, edges: 1 } })
    await expect(readTotals()).rejects.toThrow('no totals')
  })

  it('reads an instant in seconds, milliseconds or text', () => {
    const at = Date.UTC(2026, 0, 1)
    expect([at, at / 1000, new Date(at).toISOString()].map(instantMs)).toEqual([at, at, at])
    expect(instantMs(null)).toBeUndefined()
  })
})
