/** SQL reads through the Arbora `query.sql` operation (OVERSTORY-API-R012.13). */
import { z } from 'zod'
import { invoke } from './invoke'

const sqlRowsSchema = z.object({
  columns: z.array(z.string()),
  rows: z.array(z.array(z.unknown())),
  warnings: z.array(z.unknown()).default([]),
})

/** A person's text as an SQL string literal; the quote is the only character with a meaning there. */
export function sqlText(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

/** A name of the catalog as a quoted SQL identifier; the dot-joined parts name a table in its schema. */
export function sqlName(...parts: string[]): string {
  return parts.map((part) => `"${part.replace(/"/g, '""')}"`).join('.')
}

/** The test "this column contains this text", without case; `%`, `_` and `\` in the text match themselves. */
export function sqlContains(column: string, text: string): string {
  return likeText(column, `%${literalPattern(text)}%`)
}

/** The same test for a column that starts with this text. */
export function sqlStartsWith(column: string, text: string): string {
  return likeText(column, `${literalPattern(text)}%`)
}

const literalPattern = (text: string): string => text.replace(/[\\%_]/g, '\\$&')
const likeText = (column: string, pattern: string): string =>
  `lower(${column}) LIKE lower(${sqlText(pattern)}) ESCAPE '\\'`

/** Run one SQL read and return its rows by column name. */
export async function runSql(query: string, signal?: AbortSignal): Promise<Record<string, unknown>[]> {
  const { columns, rows } = await invoke('query.sql', { query }, sqlRowsSchema, { signal })
  return rows.map((cells) => Object.fromEntries(columns.map((column, index) => [column, cells[index]])))
}
