/**
 * @file adapters/sql.ts
 * @description The SQL modality of the Atlas workbench: the catalog as a tree and any read as a
 * table, through `query.sql` (OVERSTORY-API-R012.15). Filters go into the catalog listing; once a
 * person opens a table the console holds that table's SELECT and the filters step aside.
 */
import { Table2 } from 'lucide-react'

import { readCatalog, type CatalogColumn, type CatalogRelation, type CatalogSchema } from '@/lib/arbora-api/catalog'
import { runSql, sqlContains, sqlName, sqlStartsWith, sqlText } from '@/lib/arbora-api/sql'

import type {
  CompileRequest,
  ExecuteRequest,
  IntrospectRequest,
  ModalityAdapter,
  ParseRequest,
  PivotRequest,
} from '../adapter'
import { rowsToGraph } from '../projection'
import { refusalText } from './graph-rows'
import type {
  AdapterCapabilities,
  Column,
  FilterClause,
  FilterOperator,
  GraphProjection,
  Pivot,
  ResultSet,
  Row,
  RowSet,
  SchemaNode,
  SchemaTree,
} from '../types'
import { ALL_FILTER_OPERATORS, EMPTY_FILTER_SET } from '../types'

const ID = 'sql'
const DEFAULT_TABLE_LIMIT = 50

export interface SqlQuery {
  text: string
}

const CAPABILITIES: AdapterCapabilities = {
  introspect: true,
  filters: ALL_FILTER_OPERATORS,
  freeTextSearch: true,
  sort: true,
  rawQuery: true,
  rawQueryLanguage: 'sql',
  graphProjection: true,
  pivots: true,
  live: false,
  notes: {
    filters:
      'Filters push down into the catalog listing (table_schema / table_name / table_type). Open a table to edit its SELECT directly — this modality has no column-level filter pushdown into arbitrary tables.',
    graphProjection:
      'Columns named "*_id" are treated as links to the row with that id; they are not confirmed foreign keys.',
  },
}

// ---------------------------------------------------------------------------
// compile — FilterSet -> the catalog-listing SELECT
// ---------------------------------------------------------------------------

const CATALOG_LISTING_FIELDS = new Set(['table_schema', 'table_name', 'table_type'])

/** Render a filter/search value as a SQL string literal's text, without relying on
 * `String()`'s ambient `[object Object]` fallback for a non-primitive
 * (`@typescript-eslint/no-base-to-string`). */
function literalText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value)
  return JSON.stringify(value)
}

function sqlLiteral(value: unknown): string {
  return sqlText(literalText(value))
}

function inClauseValues(value: FilterClause['value']): string {
  const values = Array.isArray(value) ? value : [value]
  return values.map(sqlLiteral).join(', ')
}

type FragmentBuilder = (column: string, clause: FilterClause) => string

const FRAGMENTS: Readonly<Record<FilterOperator, FragmentBuilder>> = {
  eq: (column, clause) => `${column} = ${sqlLiteral(clause.value)}`,
  neq: (column, clause) => `${column} != ${sqlLiteral(clause.value)}`,
  contains: (column, clause) => sqlContains(column, literalText(clause.value)),
  startsWith: (column, clause) => sqlStartsWith(column, literalText(clause.value)),
  gt: (column, clause) => `${column} > ${sqlLiteral(clause.value)}`,
  gte: (column, clause) => `${column} >= ${sqlLiteral(clause.value)}`,
  lt: (column, clause) => `${column} < ${sqlLiteral(clause.value)}`,
  lte: (column, clause) => `${column} <= ${sqlLiteral(clause.value)}`,
  in: (column, clause) => `${column} IN (${inClauseValues(clause.value)})`,
  exists: (column) => `${column} IS NOT NULL`,
  missing: (column) => `${column} IS NULL`,
}

/** One clause -> a SQL fragment, or `null` for a field this adapter's default query
 * does not recognize (a column-level filter left over from a different table's tree —
 * see `capabilities().notes.filters`). */
function clauseFragment(clause: FilterClause): string | null {
  if (!CATALOG_LISTING_FIELDS.has(clause.field)) return null
  return FRAGMENTS[clause.op](clause.field, clause)
}

function searchFragment(search: string): string | null {
  const trimmed = search.trim()
  if (trimmed === '') return null
  return `(${sqlContains('table_name', trimmed)} OR ${sqlContains('table_schema', trimmed)})`
}

function whereClause(request: CompileRequest): string {
  const fragments = request.filters.clauses.map(clauseFragment).filter((f): f is string => f !== null)
  const search = searchFragment(request.filters.search)
  const parts = search ? [...fragments, search] : fragments
  if (parts.length === 0) return ''
  const joiner = request.filters.combinator === 'or' ? ' OR ' : ' AND '
  return `\nWHERE ${parts.join(joiner)}`
}

function orderClause(sort: CompileRequest['filters']['sort']): string {
  if (!sort || !CATALOG_LISTING_FIELDS.has(sort.field)) return '\nORDER BY table_schema, table_name'
  return `\nORDER BY ${sort.field} ${sort.direction.toUpperCase()}`
}

/** `FilterSet` -> a SELECT over `information_schema.tables`. */
export function compileSql(request: CompileRequest): SqlQuery {
  const limit = Math.min(request.filters.limit, request.ctx.limit)
  const text =
    'SELECT table_catalog, table_schema, table_name, table_type FROM information_schema.tables' +
    whereClause(request) +
    orderClause(request.filters.sort) +
    `\nLIMIT ${String(limit)}`
  return { text }
}

// ---------------------------------------------------------------------------
// introspect
// ---------------------------------------------------------------------------

function relationSeedQuery(relation: CatalogRelation, limit: number): string {
  return `SELECT * FROM ${sqlName(relation.schema, relation.name)} LIMIT ${String(limit)}`
}

function columnFieldType(dataType: string): SchemaNode['dataType'] {
  const normalized = dataType.toLowerCase()
  if (normalized.includes('int') || normalized.includes('float') || normalized.includes('numeric')) return 'number'
  if (normalized.includes('bool')) return 'boolean'
  if (normalized.includes('timestamp') || normalized.includes('date')) return 'date'
  return normalized ? 'string' : 'unknown'
}

function columnNode(column: CatalogColumn): SchemaNode {
  return { id: `col:${column.name}`, label: column.name, kind: 'field', dataType: columnFieldType(column.dataType) }
}

function relationNode(relation: CatalogRelation, limit: number): SchemaNode {
  return {
    id: `table:${relation.schema}.${relation.name}`,
    label: `${relation.schema}.${relation.name}`,
    kind: 'collection',
    count: relation.columns.length,
    seedQuery: relationSeedQuery(relation, limit),
    children: relation.columns.map(columnNode),
  }
}

function schemaNode(schema: CatalogSchema, limit: number): SchemaNode {
  return {
    id: `schema:${schema.schema}`,
    label: schema.schema,
    kind: 'source',
    children: schema.tables.map((relation) => relationNode(relation, limit)),
  }
}

async function introspect({ ctx, signal }: IntrospectRequest): Promise<SchemaTree> {
  try {
    const schemas = await readCatalog(signal)
    const limit = ctx.limit || DEFAULT_TABLE_LIMIT
    return { adapterId: ID, roots: schemas.map((schema) => schemaNode(schema, limit)), unavailable: false }
  } catch (error) {
    if (signal.aborted) throw error
    return { adapterId: ID, roots: [], unavailable: true, note: refusalText(error) }
  }
}

// ---------------------------------------------------------------------------
// execute
// ---------------------------------------------------------------------------

function emptyResult(degraded: string, elapsedMs: number): ResultSet<Row[]> {
  return {
    adapterId: ID,
    shape: 'empty',
    payload: [],
    stats: { elapsedMs, rowCount: 0, truncated: false },
    degraded,
    sources: [],
  }
}

async function execute({ query, ctx, signal }: ExecuteRequest<SqlQuery>): Promise<ResultSet<Row[]>> {
  const started = Date.now()
  try {
    const rows = await runSql(query.text, signal)
    return {
      adapterId: ID,
      shape: rows.length === 0 ? 'empty' : 'rows',
      payload: rows,
      stats: { elapsedMs: Date.now() - started, rowCount: rows.length, truncated: rows.length >= ctx.limit },
      degraded: null,
      sources: [],
    }
  } catch (error) {
    if (signal.aborted) throw error
    return emptyResult(refusalText(error), Date.now() - started)
  }
}

// ---------------------------------------------------------------------------
// projections
// ---------------------------------------------------------------------------

function inferColumns(rows: Row[]): Column[] {
  if (rows.length === 0) return []
  return Object.keys(rows[0]).map((key) => ({ key, label: key, type: 'unknown' as const }))
}

function toRows(result: ResultSet<Row[]>): RowSet {
  return { columns: inferColumns(result.payload), rows: result.payload }
}

/** Columns that by their name hold the id of another row. */
function heuristicLinkColumns(rows: Row[]): string[] {
  if (rows.length === 0) return []
  return Object.keys(rows[0]).filter((key) => /_id$/i.test(key))
}

function toGraph(result: ResultSet<Row[]>): GraphProjection {
  const rowSet = toRows(result)
  return rowsToGraph(rowSet, { linkColumns: heuristicLinkColumns(result.payload), defaultType: 'Row' })
}

// ---------------------------------------------------------------------------
// pivots
// ---------------------------------------------------------------------------

/** Refine the current catalog listing to just this cell's value — the SQL analogue
 * of `graph.ts`'s "all X-type nodes" pivot, scoped to what `compile()` understands. */
function pivots(request: PivotRequest<Row[]>): Pivot[] {
  const { selection } = request
  if (!selection.type || !CATALOG_LISTING_FIELDS.has(selection.type)) return []
  const value = selection.data[selection.type]
  if (typeof value !== 'string' || value === '') return []
  return [
    {
      id: `sql:${selection.type}:${value}`,
      label: `Only ${selection.type} = ${value}`,
      description: 'Re-run this modality filtered to the selected value.',
      targetAdapterId: ID,
      filters: {
        ...EMPTY_FILTER_SET,
        clauses: [{ id: `pivot-${selection.type}`, field: selection.type, op: 'eq', value }],
      },
    },
  ]
}

// ---------------------------------------------------------------------------
// adapter
// ---------------------------------------------------------------------------

const sqlAdapter: ModalityAdapter<SqlQuery, Row[]> = {
  id: ID,
  label: 'SQL / Catalog',
  description: 'Tables and views over the engine SQL surface, browsable and queryable.',
  icon: Table2,
  capabilities: () => CAPABILITIES,
  introspect,
  compile: compileSql,
  describe: (query) => query.text,
  parse: ({ text }: ParseRequest) => ({ text }),
  execute,
  toRows,
  toGraph,
  pivots,
}

export default sqlAdapter
