/**
 * Browser adapter for the Arbora specification reader (`sdd.documents.read`).
 * Each answer is the text of the documents in the configured specification
 * repository; the browser derives no status, story or task from it.
 */
import { z } from 'zod'
import { callServed, type ServedReply } from './served'

export type SddKind = 'constitution' | 'spec' | 'plan' | 'task'

const documentSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  path: z.string(),
})
const readSchema = z.object({ value: z.object({ documents: z.array(documentSchema), truncated: z.boolean() }) })

export type SddDocument = z.infer<typeof documentSchema>
export type SddDocuments = z.infer<typeof readSchema>['value']

/** Read every document of one kind. */
export async function readSddDocuments(kind: SddKind, signal?: AbortSignal): Promise<ServedReply<SddDocuments>> {
  const reply = await callServed('sdd.documents.read', { kind }, readSchema, { signal })
  return reply.kind === 'ready' ? { kind: 'ready', result: reply.result.value } : reply
}
