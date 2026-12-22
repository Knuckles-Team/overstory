// spec: OVERSTORY-API-R012.15
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Refusal } from '@/__tests__/graph-ops'
import { sqlFetch } from '@/__tests__/sql-ops'
import { buildBm25SearchSql, buildVectorSearchSql, fetchColumnStats, rrfFuse } from '../catalog-api'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('buildVectorSearchSql', () => {
  it('builds a cosine-distance ORDER BY using medulla_embed over a validated relation/column', () => {
    const sql = buildVectorSearchSql({
      relation: { schema: 'public', table: 'widgets' },
      column: 'title',
      queryText: 'leak',
    })
    expect(sql).toContain('FROM "public"."widgets"')
    expect(sql).toContain('"title" <=> medulla_embed(\'leak\')')
    expect(sql).toContain('ORDER BY distance LIMIT 10')
  })

  it('escapes a single quote in the search text so it cannot break out of the literal', () => {
    const sql = buildVectorSearchSql({
      relation: { schema: 'public', table: 'widgets' },
      column: 'title',
      queryText: "o'brien",
    })
    expect(sql).toContain("medulla_embed('o''brien')")
  })

  it('bounds the limit to [1, 50]', () => {
    const sql = buildVectorSearchSql({
      relation: { schema: 'public', table: 'widgets' },
      column: 'title',
      queryText: 'x',
      limit: 9999,
    })
    expect(sql).toContain('LIMIT 50')
  })
})

describe('buildBm25SearchSql', () => {
  it('builds the confirmed 2-arg bm25_score(doc, query) form', () => {
    const sql = buildBm25SearchSql({
      relation: { schema: 'public', table: 'widgets' },
      column: 'title',
      queryText: 'leak',
    })
    expect(sql).toContain('bm25_score("title", \'leak\')')
    expect(sql).toContain('ORDER BY score DESC LIMIT 10')
  })
})

describe('rrfFuse', () => {
  it('ranks a row appearing in both legs above one appearing in only one', () => {
    const vectorRows = [{ id: 'a' }, { id: 'b' }]
    const bm25Rows = [{ id: 'b' }, { id: 'c' }]
    const fused = rrfFuse({ vectorRows, bm25Rows, pkColumn: 'id' })
    expect(fused[0].row).toEqual({ id: 'b' })
    expect(fused[0].inVector).toBe(true)
    expect(fused[0].inBm25).toBe(true)
    expect(fused.map((h) => h.row.id)).toEqual(['b', 'a', 'c'])
  })

  it('falls back to a row-shape identity when no PK column is known', () => {
    const vectorRows = [{ title: 'x', distance: 0.1 }]
    const bm25Rows = [{ title: 'x', score: 9 }]
    const fused = rrfFuse({ vectorRows, bm25Rows, pkColumn: null })
    expect(fused).toHaveLength(1)
    expect(fused[0].inVector).toBe(true)
    expect(fused[0].inBm25).toBe(true)
  })
})

describe('fetchColumnStats', () => {
  const ref = { schema: 'public', table: 'widgets' }

  it('reads counts, samples and lengths of one column', async () => {
    vi.stubGlobal(
      'fetch',
      sqlFetch((query) => {
        if (query.includes('row_count')) return [{ row_count: 4, distinct_count: 2 }]
        if (query.includes('bucket')) return [{ bucket: '<8', bucket_count: 4 }]
        return [{ sample: 'leak' }]
      }),
    )
    expect(await fetchColumnStats(ref, 'title')).toEqual({
      rowCount: 4,
      distinctCount: 2,
      distinctRatio: 0.5,
      sampleValues: ['leak'],
      lengthHistogram: [{ bucket: '<8', count: 4 }],
    })
  })

  it('gives no empty statistics when a read is refused', async () => {
    vi.stubGlobal(
      'fetch',
      sqlFetch(() => new Refusal(403, 'not yours')),
    )
    await expect(fetchColumnStats(ref, 'title')).rejects.toThrow('refused')
  })
})
