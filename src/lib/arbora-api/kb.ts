/**
 * Browser adapter for the Arbora knowledge-base reader (`kb.articles.read`):
 * one operation that lists articles, searches them or reads one.
 */
import { z } from 'zod'
import { callServed, type ServedReply } from './served'

const articleSchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  body: z.string(),
  tags: z.array(z.string()),
  updated_at: z.string().nullish(),
})
const readSchema = z.object({ value: z.object({ articles: z.array(articleSchema), truncated: z.boolean() }) })

export type KbArticle = z.infer<typeof articleSchema>
export type KbArticles = z.infer<typeof readSchema>['value']

/** List articles, or search them when a query is given. */
export async function readKbArticles(query: string, signal?: AbortSignal): Promise<ServedReply<KbArticles>> {
  const params = query ? { query, limit: 100 } : { limit: 100 }
  const reply = await callServed('kb.articles.read', params, readSchema, { signal })
  return reply.kind === 'ready' ? { kind: 'ready', result: reply.result.value } : reply
}
