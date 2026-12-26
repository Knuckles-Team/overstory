/**
 * @file adapters/uql.ts
 * @description Native UQL; the engine stays the grammar authority and gets the text unchanged.
 */
import { Braces } from 'lucide-react'

import { runUql } from '@/lib/arbora-api/uql'

import type { ModalityAdapter } from '../adapter'
import { rowsToGraph } from '../projection'
import type { AdapterCapabilities, GraphProjection, ResultSet, Row } from '../types'

import { readRows, rowSetOf, TYPE_LIMIT, typeTree } from './graph-rows'
import {
  compileUql,
  parseUql,
  rawQueryError,
  UqlSafetyError,
  UQL_SERVER_RESULT_LIMIT,
  type UqlQuery,
} from './uql-query'

export { boundedUqlLimit, compileUql, parseUql, UqlCompileError, type UqlQuery, UqlSafetyError } from './uql-query'

const ID = 'uql'

const CAPABILITIES: AdapterCapabilities = {
  introspect: true,
  filters: ['eq', 'gt', 'lt'],
  freeTextSearch: true,
  sort: false,
  rawQuery: true,
  rawQueryLanguage: 'uql',
  graphProjection: true,
  pivots: false,
  live: false,
  notes: {
    filters:
      'Native UQL WHERE supports equality and non-negative numeric comparisons; free text uses the native TEXT stage. ' +
      'Unsupported facet operators are rejected instead of dropped.',
    sort: 'UQL has no modality-neutral sort stage. Use native RANK/RERANK stages in the query text.',
    graphProjection:
      'UQL results project as an unconnected candidate cloud. Relationships are never inferred; ' +
      'use the property graph modality for explicit relationships.',
    rawQuery: `Raw UQL is sent to the engine unchanged, but Atlas requires one terminal literal LIMIT at or below ${String(
      UQL_SERVER_RESULT_LIMIT,
    )}.`,
  },
}

function toGraph(found: ResultSet<Row[]>): GraphProjection {
  const rowSet = rowSetOf(found)
  const present = (key: string) => (rowSet.columns.some((column) => column.key === key) ? key : undefined)
  return rowsToGraph(rowSet, {
    keyColumn: present('id'),
    labelColumn: present('name'),
    typeColumn: present('type'),
    defaultType: 'UQL result',
  })
}

function labelQuery(label: string): string | undefined {
  return /^[A-Za-z_]\w*$/.test(label) ? `MATCH (:${label}) |> LIMIT ${String(TYPE_LIMIT)}` : undefined
}

async function read({ text, limit }: UqlQuery, cap: number, signal: AbortSignal): Promise<Row[]> {
  const error = rawQueryError({ text, limit, graph: null }, cap)
  if (error !== null) throw new UqlSafetyError(error)
  return runUql(text, {}, signal)
}

const uqlAdapter: ModalityAdapter<UqlQuery, Row[]> = {
  id: ID,
  label: 'UQL / Unified Query',
  description:
    'Native cross-modal pipelines over graph, vector, text, temporal, epistemic, and registered foreign sources.',
  icon: Braces,
  capabilities: () => CAPABILITIES,
  introspect: (request) => typeTree(ID, request, labelQuery, ['id', 'score']),
  compile: compileUql,
  describe: (query) => query.text,
  parse: parseUql,
  execute: (request) => readRows(ID, request, () => read(request.query, request.ctx.limit, request.signal)),
  toRows: rowSetOf,
  toGraph,
}

export default uqlAdapter
