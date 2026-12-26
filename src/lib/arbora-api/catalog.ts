/** The tables and views a person may read, from `information_schema` through `query.sql` (OVERSTORY-API-R012.15). */
import { runSql } from './sql'

const RELATIONS =
  'SELECT table_catalog, table_schema, table_name, table_type FROM information_schema.tables ' +
  'ORDER BY table_catalog, table_schema, table_name'
const COLUMNS =
  'SELECT table_schema, table_name, column_name, ordinal_position, data_type, udt_name ' +
  'FROM information_schema.columns ORDER BY table_schema, table_name, ordinal_position'
const KEYS =
  'SELECT k.table_schema, k.table_name, k.column_name FROM information_schema.key_column_usage k ' +
  'JOIN information_schema.table_constraints c ON c.constraint_name = k.constraint_name ' +
  "AND c.table_schema = k.table_schema AND c.table_name = k.table_name WHERE c.constraint_type = 'PRIMARY KEY'"

/** One column. The engine keeps no information on whether a column may be empty, so none is given. */
export interface CatalogColumn {
  name: string
  position: number
  dataType: string
  udtName: string
  primaryKey: boolean
}

export interface CatalogRelation {
  catalog: string
  schema: string
  name: string
  kind: 'table' | 'view'
  columns: CatalogColumn[]
}

export interface CatalogSchema {
  schema: string
  tables: CatalogRelation[]
}

type Row = Record<string, unknown>

const text = (value: unknown): string => (typeof value === 'string' ? value : '')
const keyOf = (...parts: unknown[]): string => JSON.stringify(parts)

function columnsByRelation(columns: Row[], keys: Row[]): Map<string, CatalogColumn[]> {
  const primary = new Set(keys.map((key) => keyOf(key.table_schema, key.table_name, key.column_name)))
  const found = new Map<string, CatalogColumn[]>()
  for (const row of columns) {
    const relation = keyOf(row.table_schema, row.table_name)
    const listed = found.get(relation) ?? []
    listed.push({
      name: text(row.column_name),
      position: Number(row.ordinal_position),
      dataType: text(row.data_type),
      udtName: text(row.udt_name),
      primaryKey: primary.has(keyOf(row.table_schema, row.table_name, row.column_name)),
    })
    found.set(relation, listed)
  }
  return found
}

/** Every schema with its tables, views and their columns. */
export async function readCatalog(signal?: AbortSignal): Promise<CatalogSchema[]> {
  const [relations, columns, keys] = await Promise.all([
    runSql(RELATIONS, signal),
    runSql(COLUMNS, signal),
    runSql(KEYS, signal),
  ])
  const listed = columnsByRelation(columns, keys)
  const schemas = new Map<string, CatalogRelation[]>()
  for (const row of relations) {
    const schema = text(row.table_schema)
    const tables = schemas.get(schema) ?? []
    tables.push({
      catalog: text(row.table_catalog),
      schema,
      name: text(row.table_name),
      kind: text(row.table_type) === 'VIEW' ? 'view' : 'table',
      columns: listed.get(keyOf(row.table_schema, row.table_name)) ?? [],
    })
    schemas.set(schema, tables)
  }
  return [...schemas].map(([schema, tables]) => ({ schema, tables }))
}
