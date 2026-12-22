/**
 * @file adapters/property-graph-query.ts
 * @description The query texts of the property graph modality (OVERSTORY-API-R012.13).
 *
 * Filters, sorting, type counts, pivots and path expansion are UQL texts. The engine's UQL
 * has no "contains" test and no sort by id, so those reads are SQL over the `nodes` table.
 * A Cypher text never becomes a request: {@link rewriteCypher} offers its UQL form instead.
 */
import { sqlContains, sqlText } from '@/lib/arbora-api/sql'

import type { CompileRequest } from '../adapter'
import type { FilterClause, FilterSet } from '../types'

import { TYPE_LIMIT } from './graph-rows'
import { rawQueryError as uqlQueryError } from './uql-query'

export const PROPERTY_GRAPH_LIMIT = 256

export interface PropertyGraphQuery {
  language: 'uql' | 'sql'
  text: string
  limit: number
}

export class PropertyGraphQueryError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PropertyGraphQueryError'
  }
}

const FIELDS: Partial<Record<string, string>> = { id: 'id', name: 'name', type: 'node_type', node_type: 'node_type' }
const RETURN_FIELDS = 'RETURN name, node_type'
const SQL_SELECT = 'SELECT id, name, node_type FROM nodes'

export function boundedLimit(requested: number, contextLimit: number): number {
  const whole = (value: number) => (Number.isFinite(value) ? Math.floor(value) : PROPERTY_GRAPH_LIMIT)
  return Math.max(1, Math.min(whole(requested), whole(contextLimit), PROPERTY_GRAPH_LIMIT))
}

function columnOf(field: string): string {
  const column = FIELDS[field.toLowerCase()]
  if (!column) throw new PropertyGraphQueryError(`The property graph has no filter field: ${field}`)
  return column
}

function scalarText(value: FilterClause['value']): string {
  if (value === undefined || Array.isArray(value))
    throw new PropertyGraphQueryError('A property graph filter needs one value.')
  return String(value)
}

function predicate(clause: FilterClause): string {
  const column = columnOf(clause.field)
  const value = scalarText(clause.value)
  if (clause.op === 'eq') return `${column} = ${sqlText(value)}`
  if (clause.op === 'neq') return `${column} != ${sqlText(value)}`
  if (clause.op === 'contains') return sqlContains(column, value)
  throw new PropertyGraphQueryError(`The property graph has no filter operator: ${clause.op}`)
}

/** UQL and SQL write equality, AND, OR and quoted text alike, so one condition serves both. */
function condition(filters: FilterSet): string {
  const joined = filters.clauses.map(predicate).join(filters.combinator === 'or' ? ' OR ' : ' AND ')
  const search = filters.search.trim()
  if (search === '') return joined
  const found = ['id', 'name', 'node_type'].map((column) => sqlContains(column, search)).join(' OR ')
  return joined === '' ? found : `(${joined}) AND (${found})`
}

function needsSql(filters: FilterSet, sortColumn: string | null): boolean {
  return (
    filters.search.trim() !== '' || sortColumn === 'id' || filters.clauses.some((clause) => clause.op === 'contains')
  )
}

/** Compile the modality-neutral filters to one bounded read. */
export function compilePropertyGraph({ filters, ctx }: CompileRequest): PropertyGraphQuery {
  const limit = boundedLimit(filters.limit, ctx.limit)
  const where = condition(filters)
  const sortColumn = filters.sort ? columnOf(filters.sort.field) : null
  const order = sortColumn ? `ORDER BY ${sortColumn}${filters.sort?.direction === 'desc' ? ' DESC' : ''}` : null
  if (needsSql(filters, sortColumn)) {
    const parts = [SQL_SELECT, where && `WHERE ${where}`, order, `LIMIT ${String(limit)}`]
    return { language: 'sql', text: parts.filter(Boolean).join('\n'), limit }
  }
  const stages = ['MATCH ()', where && `WHERE ${where}`, order, `LIMIT ${String(limit)}`, RETURN_FIELDS]
  return { language: 'uql', text: stages.filter(Boolean).join('\n|> '), limit }
}

export function typeQuery(type: string): string {
  return `MATCH () |> WHERE node_type = ${sqlText(type)} |> LIMIT ${String(TYPE_LIMIT)} |> ${RETURN_FIELDS}`
}

export function nodeQuery(id: string): string {
  return `MATCH () |> WHERE id = ${sqlText(id)} |> LIMIT 1 |> ${RETURN_FIELDS}`
}

export function neighbourQuery(id: string): string {
  return `MATCH () |> WHERE id = ${sqlText(id)} |> TRAVERSE -[*]-> |> LIMIT ${String(TYPE_LIMIT)} |> ${RETURN_FIELDS}`
}

// ---------------------------------------------------------------------------
// Cypher texts a person saved
// ---------------------------------------------------------------------------

export interface CypherRewrite {
  /** The UQL text with the same rows, or null when the page knows no such form. */
  uql: string | null
  note: string
}

type CypherPart = 'node' | 'label' | 'field' | 'operator' | 'text' | 'projection' | 'sort' | 'direction' | 'limit'

const STRING = `'(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*"`
const NODE_READ = new RegExp(
  `^MATCH\\s*\\(\\s*(?<node>[A-Za-z_]\\w*)\\s*(?::\\s*(?<label>\\w+)\\s*)?\\)\\s*` +
    `(?:WHERE\\s+\\k<node>\\.(?<field>\\w+)\\s*(?<operator>=|<>|!=)\\s*(?<text>${STRING})\\s*)?` +
    `RETURN\\s+(?<projection>.+?)` +
    `(?:\\s+ORDER\\s+BY\\s+\\k<node>\\.(?<sort>name|node_type)(?:\\s+(?<direction>ASC|DESC))?)?` +
    `\\s+LIMIT\\s+(?<limit>\\d+)\\s*;?$`,
  'is',
)

function unquoted(literal: string): string {
  return literal.slice(1, -1).replace(/\\(.)/gs, (_, character: string) => {
    const controls: Partial<Record<string, string>> = { n: '\n', r: '\r', t: '\t' }
    return controls[character] ?? character
  })
}

function returnsNode(projection: string, node: string): boolean {
  const field = new RegExp(`^${node}(?:\\.(?:id|name|node_type)(?:\\s+AS\\s+(?:id|name|type|node_type))?)?$`, 'i')
  return projection.split(',').every((part) => field.test(part.trim()))
}

/** The words that only a Cypher text has: a MATCH without a pipeline, or a write clause of Cypher. */
export function isCypher(text: string): boolean {
  const plain = text.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/gs, "''").trim()
  if (plain.includes('|>')) return false
  return (
    /^(?:OPTIONAL\s+MATCH|MERGE|CREATE|UNWIND|CALL)\b/i.test(plain) ||
    (/^MATCH\b/i.test(plain) && /\b(?:RETURN|DELETE|SET|REMOVE|WITH)\b/i.test(plain))
  )
}

function cypherConditions({ label, field, operator, text }: Partial<Record<CypherPart, string>>): string[] {
  const conditions = label ? [`node_type = ${sqlText(label)}`] : []
  if (field && text) conditions.push(`${columnOf(field)} ${operator === '=' ? '=' : '!='} ${sqlText(unquoted(text))}`)
  return conditions
}

function uqlFor(text: string): string | null {
  const parts: Partial<Record<CypherPart, string>> = NODE_READ.exec(text.trim())?.groups ?? {}
  const { node, projection, field, sort, direction, limit } = parts
  if (!node || !projection || !limit || !returnsNode(projection, node)) return null
  if (field && !FIELDS[field.toLowerCase()]) return null
  const conditions = cypherConditions(parts)
  const stages = ['MATCH ()']
  if (conditions.length > 0) stages.push(`WHERE ${conditions.join(' AND ')}`)
  if (sort) stages.push(`ORDER BY ${sort.toLowerCase()}${direction?.toUpperCase() === 'DESC' ? ' DESC' : ''}`)
  return [...stages, `LIMIT ${limit}`, RETURN_FIELDS].join(' |> ')
}

/** The UQL text of a simple Cypher node read. The Cypher text itself is never run. */
export function rewriteCypher(text: string): CypherRewrite {
  const uql = uqlFor(text)
  return uql === null
    ? { uql, note: 'This is a Cypher query. It does not run here; write it anew in UQL.' }
    : { uql, note: 'This is a Cypher query. It does not run here; this UQL text reads the same nodes.' }
}

// ---------------------------------------------------------------------------
// Console text
// ---------------------------------------------------------------------------

/** Read console text: one bounded UQL pipeline, or one SQL SELECT. */
export function parsePropertyGraph(text: string, contextLimit: number): PropertyGraphQuery {
  if (isCypher(text)) {
    const { note, uql } = rewriteCypher(text)
    throw new PropertyGraphQueryError(uql ? `${note}\n${uql}` : note)
  }
  const cap = boundedLimit(PROPERTY_GRAPH_LIMIT, contextLimit)
  if (/^\s*SELECT\b/i.test(text)) {
    const limit = Number(/\bLIMIT\s+(\d+)\s*$/i.exec(text)?.[1])
    if (!(limit >= 1 && limit <= cap))
      throw new PropertyGraphQueryError(`A SELECT needs a final LIMIT between 1 and ${String(cap)}.`)
    return { language: 'sql', text, limit }
  }
  const limit = Number(/\|>\s*LIMIT\s+(\d+)\b/i.exec(text)?.[1])
  const error = uqlQueryError({ text, graph: null, limit }, cap)
  if (error !== null) throw new PropertyGraphQueryError(error)
  return { language: 'uql', text, limit }
}
