// spec: OVERSTORY-API-R012.15
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Refusal } from '@/__tests__/graph-ops'
import { catalogAnswer, sqlFetch } from '@/__tests__/sql-ops'
import { readCatalog } from '../catalog'
import { sqlContains, sqlName, sqlStartsWith } from '../sql'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('readCatalog', () => {
  it('reads the tables, views, columns and primary keys', async () => {
    vi.stubGlobal('fetch', sqlFetch(catalogAnswer))
    const [schema] = await readCatalog()
    expect(schema.schema).toBe('public')
    expect(schema.tables.map(({ name, kind }) => [name, kind])).toEqual([
      ['names', 'view'],
      ['widgets', 'table'],
    ])
    expect(schema.tables[0].columns).toEqual([])
    expect(schema.tables[1].columns.map(({ name, primaryKey }) => [name, primaryKey])).toEqual([
      ['id', true],
      ['owner_id', false],
      ['title', false],
    ])
  })

  it('gives no empty catalog when one read is refused', async () => {
    vi.stubGlobal(
      'fetch',
      sqlFetch((query) => (query.includes('key_column_usage') ? new Refusal(403, 'no keys') : catalogAnswer(query))),
    )
    await expect(readCatalog()).rejects.toThrow('refused')
  })
})

describe('SQL texts', () => {
  it('keeps a quote of a name inside the quotes', () => {
    expect(sqlName('public', 'a"; DROP')).toBe('"public"."a""; DROP"')
  })

  it('matches a search text literally', () => {
    expect(sqlContains('name', "50%_'")).toBe(String.raw`lower(name) LIKE lower('%50\%\_''%') ESCAPE '\'`)
    expect(sqlStartsWith('name', 'a')).toBe(String.raw`lower(name) LIKE lower('a%') ESCAPE '\'`)
  })
})
