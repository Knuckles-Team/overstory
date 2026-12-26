/** A `fetch` that answers `query.sql` with rows by column name and refuses with a reason (OVERSTORY-API-R012.15). */
import { Refusal } from './graph-ops'

const meta = { registry_digest: 'digest', api_version: 'v1' }
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export type SqlAnswer = Record<string, unknown>[] | Refusal

/** Every request but the session goes to `answer` with its SQL text. */
export function sqlFetch(answer: (query: string) => SqlAnswer): typeof fetch {
  return (input, init) => {
    if (String(input) === '/auth/session') {
      return Promise.resolve(reply({ authenticated: true, csrf_token: 'csrf-test' }))
    }
    if (!String(input).endsWith('/api/v1/ops/query.sql')) return Promise.resolve(reply({}, 404))
    const { query } = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as { query: string }
    const value = answer(query)
    if (value instanceof Refusal) {
      const error = {
        code: 'REFUSED',
        source: 'arbora',
        message: value.reason,
        retryable: false,
        details: { reason: value.reason },
      }
      return Promise.resolve(reply({ ok: false, error, meta }, value.status))
    }
    const columns = Object.keys(value.at(0) ?? {})
    const rows = value.map((row) => columns.map((column) => row[column]))
    return Promise.resolve(reply({ ok: true, result: { columns, rows, warnings: [] }, meta }))
  }
}

/** The catalog of one table `widgets` and one view `names`. */
export function catalogAnswer(query: string): SqlAnswer {
  const at = { table_schema: 'public' }
  if (query.includes('key_column_usage')) return [{ ...at, table_name: 'widgets', column_name: 'id' }]
  if (query.includes('information_schema.columns')) {
    return ['id', 'owner_id', 'title'].map((column_name, index) => ({
      ...at,
      table_name: 'widgets',
      column_name,
      ordinal_position: index + 1,
      data_type: 'text',
      udt_name: 'text',
    }))
  }
  return [
    { table_catalog: 'medulla', ...at, table_name: 'names', table_type: 'VIEW' },
    { table_catalog: 'medulla', ...at, table_name: 'widgets', table_type: 'BASE TABLE' },
  ]
}
