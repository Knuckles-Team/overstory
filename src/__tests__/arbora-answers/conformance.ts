/**
 * What arbora would never answer is no stand-in for its answer (OVERSTORY-APPS-R050.1).
 *
 * An operation with a published result schema is checked against that schema. For one whose
 * schema says only "an object", the answers in `recorded.json` give the shape; the
 * loopback job asks a running arbora the same questions and compares.
 */
import { z } from 'zod'

type Json = null | boolean | number | string | Json[] | JsonRecord
interface JsonRecord {
  [name: string]: Json
}
type JsonSchema = JsonRecord

const PREFIX = '/api/v1/ops/'
/** Records whose names are data: every entry has the shape of the recorded ones. */
const KEYED_BY_DATA = new Set(['fleet.status.value.children', 'memory.list.value.entries[].value'])

/** What arbora publishes, and what it answered to the recorder. */
export interface ArboraAnswers {
  openapi: { paths: object; components: { schemas: object } }
  recorded: object
}

function published(openapi: ArboraAnswers['openapi'], operation: string): JsonSchema | null {
  const paths = openapi.paths as Record<string, { post?: { responses?: Json } } | undefined>
  const responses = paths[PREFIX + operation]?.post?.responses as JsonSchema | undefined
  const content = (responses?.['200'] as JsonSchema | undefined)?.content as JsonSchema | undefined
  return ((content?.['application/json'] as JsonSchema | undefined)?.schema as JsonSchema | undefined) ?? null
}

/** Whether the schema describes the answer: it names something below its `value`, and is no reference to the engine's catalog. */
function saysMore(schema: JsonSchema): boolean {
  if (schema.title === 'EgSchemaRef') return false
  const value = (schema.properties as JsonSchema | undefined)?.value as JsonSchema | undefined
  if (!value) return Boolean(schema.properties)
  return ['properties', '$ref', 'items', 'anyOf'].some((keyword) => keyword in value)
}

function fromSchema(openapi: ArboraAnswers['openapi'], schema: JsonSchema): z.ZodType {
  const bundled = { ...schema, $defs: openapi.components.schemas }
  const text = JSON.stringify(bundled).replaceAll('#/components/schemas/', '#/$defs/')
  return z.fromJSONSchema(JSON.parse(text) as Parameters<typeof z.fromJSONSchema>[0])
}

const isRecord = (value: Json): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** A field that only some of the recorded answers carry is optional. */
function recordShape(values: JsonRecord[], at: string): z.ZodType {
  if (KEYED_BY_DATA.has(at))
    return z.record(
      z.string(),
      shapeOf(
        values.flatMap((value) => Object.values(value)),
        `${at}.*`,
      ),
    )
  const names = [...new Set(values.flatMap((value) => Object.keys(value)))]
  return z.strictObject(
    Object.fromEntries(
      names.map((name) => {
        const held = values.filter((value) => name in value).map((value) => value[name])
        const part = shapeOf(held, `${at}.${name}`)
        return [name, held.length === values.length ? part : part.optional()]
      }),
    ),
  )
}

function shapeOf(values: Json[], at: string): z.ZodType {
  const known = values.filter((value) => value !== null)
  if (known.length === 0) return z.unknown()
  const kinds: z.ZodType[] = []
  const lists = known.filter((value) => Array.isArray(value))
  if (lists.length > 0) kinds.push(z.array(shapeOf(lists.flat(), `${at}[]`)))
  const records = known.filter(isRecord)
  if (records.length > 0) kinds.push(recordShape(records, at))
  if (known.some((value) => typeof value === 'string')) kinds.push(z.string())
  if (known.some((value) => typeof value === 'number')) kinds.push(z.number())
  if (known.some((value) => typeof value === 'boolean')) kinds.push(z.boolean())
  // A null in one answer does not say that the next one is null too.
  return z.union(kinds as [z.ZodType, ...z.ZodType[]]).nullable()
}

function shapeFor({ openapi, recorded }: ArboraAnswers, operation: string): z.ZodType | null {
  const schema = published(openapi, operation)
  if (schema && saysMore(schema)) return fromSchema(openapi, schema)
  const answers = (recorded as Record<string, Json[]>)[operation]
  return answers ? shapeOf(answers, operation) : null
}

/** A check that says why arbora would not answer a body, or an empty text. */
export function departureCheck(arbora: ArboraAnswers): (endpoint: string, body: unknown) => string {
  const shapes = new Map<string, z.ZodType | null>()
  return (endpoint, body) => {
    if (!endpoint.startsWith(PREFIX)) return ''
    const { ok, result } = (body ?? {}) as { ok?: unknown; result?: unknown }
    if (ok !== true) return ''
    const operation = endpoint.slice(PREFIX.length)
    if (!shapes.has(operation)) shapes.set(operation, shapeFor(arbora, operation))
    const shape = shapes.get(operation)
    if (!shape) return `${operation}: arbora publishes no shape for it and no answer is recorded`
    const checked = shape.safeParse(result)
    if (checked.success) return ''
    const [issue] = checked.error.issues
    return `${operation}: ${issue.path.join('.') || 'result'}: ${issue.message}`
  }
}
