/**
 * @file adapters/property-graph.ts
 * @description The property graph through `query.uql` and `query.sql` (OVERSTORY-API-R012.13).
 */
import { Workflow } from 'lucide-react'

import { runSql } from '@/lib/arbora-api/sql'
import { runUql } from '@/lib/arbora-api/uql'

import type { ModalityAdapter, PivotRequest } from '../adapter'
import { rowsToGraph } from '../projection'
import { toDisplayText } from '../text'
import type { AdapterCapabilities, GraphProjection, Pivot, ResultSet, Row } from '../types'
import { EMPTY_FILTER_SET, MINIMAL_FILTER_OPERATORS } from '../types'

import { readRows, rowSetOf, typeTree } from './graph-rows'
import {
  compilePropertyGraph,
  neighbourQuery,
  nodeQuery,
  parsePropertyGraph,
  PROPERTY_GRAPH_LIMIT,
  type PropertyGraphQuery,
  typeQuery,
} from './property-graph-query'

const ID = 'property-graph'

const CAPABILITIES: AdapterCapabilities = {
  introspect: true,
  filters: MINIMAL_FILTER_OPERATORS,
  freeTextSearch: true,
  sort: true,
  rawQuery: true,
  rawQueryLanguage: 'uql',
  graphProjection: true,
  pivots: true,
  live: false,
  notes: {
    filters: 'Filters run in the engine over id, name and type. "Contains" and the text search are sent as SQL.',
    graphProjection: 'Rows become nodes; the rows of an EDGES query become relationships.',
    limit: `Every read has one limit of at most ${String(PROPERTY_GRAPH_LIMIT)} rows.`,
    rawQuery: 'Write one UQL pipeline or one SQL SELECT, with a limit. A Cypher text does not run here.',
  },
}

function displayRow({ node_type: type, ...row }: Row): Row {
  return type === undefined ? row : { ...row, type }
}

async function read(query: PropertyGraphQuery, signal: AbortSignal): Promise<Row[]> {
  const rows = query.language === 'sql' ? await runSql(query.text, signal) : await runUql(query.text, {}, signal)
  return rows.map(displayRow)
}

/** The rows of an EDGES query, as relationships between the ids they name. */
function relationships(rows: Row[]): GraphProjection {
  const ids = [...new Set(rows.flatMap((row) => [toDisplayText(row.source), toDisplayText(row.target)]))]
  return {
    nodes: ids.map((id) => ({ id, label: id, type: 'Node' })),
    edges: rows.map((row) => ({
      source: toDisplayText(row.source),
      target: toDisplayText(row.target),
      type: toDisplayText(row.rel) || 'related',
    })),
    truncated: false,
  }
}

const isEdge = (row: Row) => typeof row.source === 'string' && typeof row.target === 'string'

function toGraph(found: ResultSet<Row[]>): GraphProjection {
  if (found.payload.length > 0 && found.payload.every(isEdge)) return relationships(found.payload)
  const rowSet = rowSetOf(found)
  const has = (key: string) => rowSet.columns.some((column) => column.key === key)
  return rowsToGraph(rowSet, {
    labelColumn: has('name') ? 'name' : undefined,
    typeColumn: has('type') ? 'type' : undefined,
    linkColumns: rowSet.columns.map(({ key }) => key).filter((key) => /_id$/i.test(key)),
    defaultType: 'Node',
  })
}

function pivots({ selection }: PivotRequest<Row[]>): Pivot[] {
  const offers: Pivot[] = []
  const offer = (pivot: Omit<Pivot, 'targetAdapterId' | 'filters'> & { targetAdapterId?: string }) =>
    offers.push({ targetAdapterId: ID, filters: EMPTY_FILTER_SET, ...pivot })
  if (selection.id) {
    offer({
      id: `property-graph:node:${selection.id}`,
      label: 'Inspect this node',
      description: 'Read the selected node by its id.',
      seedQuery: nodeQuery(selection.id),
    })
    offer({
      id: `property-graph:neighbours:${selection.id}`,
      label: 'Nodes this node points to',
      description: 'Follow every relationship that starts at the selected node.',
      seedQuery: neighbourQuery(selection.id),
    })
  }
  const type = typeof selection.data.type === 'string' ? selection.data.type : selection.type
  if (type)
    offer({
      id: `property-graph:type:${type}`,
      label: `All ${type} nodes`,
      description: 'Read the nodes of this type.',
      seedQuery: typeQuery(type),
    })
  if (/^(?:https?:|urn:)[^<>\s]+$/i.test(selection.id))
    offer({
      id: `sparql:describe:${selection.id}`,
      label: 'Describe in SPARQL',
      description: 'Open this IRI in the RDF modality.',
      targetAdapterId: 'sparql',
      seedQuery: `SELECT ?s ?p ?o WHERE { VALUES ?s { <${selection.id}> } ?s ?p ?o } LIMIT 100`,
    })
  return offers
}

const propertyGraphAdapter: ModalityAdapter<PropertyGraphQuery, Row[]> = {
  id: ID,
  label: 'Property Graph',
  description: 'Nodes and relationships by id, name and type, read with UQL.',
  icon: Workflow,
  capabilities: () => CAPABILITIES,
  introspect: (request) => typeTree(ID, request, typeQuery, ['id', 'name', 'type']),
  compile: compilePropertyGraph,
  describe: (query) => query.text,
  parse: ({ text, ctx }) => parsePropertyGraph(text, ctx.limit),
  execute: (request) =>
    readRows(ID, request, () => read(parsePropertyGraph(request.query.text, request.ctx.limit), request.signal)),
  toRows: rowSetOf,
  toGraph,
  pivots,
}

export default propertyGraphAdapter
