/**
 * Browser adapter for the Arbora workspace file operations
 * (`workspace.files.list|read|write|delete`). A listing covers one folder.
 * File content travels as base64.
 */
import { z } from 'zod'
import { callServed, type ServedReply } from './served'

const listSchema = z.object({
  value: z.object({
    entries: z.array(
      z.object({
        name: z.string(),
        kind: z.enum(['file', 'directory']),
        size: z.number(),
        modified_at: z.string(),
      }),
    ),
  }),
})
const readSchema = z.object({ value: z.object({ content_base64: z.string(), media_type: z.string() }) })
const writeSchema = z.object({ value: z.object({ path: z.string() }) })
const deleteSchema = z.object({ value: z.object({ deleted: z.boolean() }) })

export interface WorkspaceEntry {
  /** Path from the workspace root. */
  name: string
  isDir: boolean
  size: number
  modified: string
}

export interface WorkspaceFile {
  bytes: Uint8Array<ArrayBuffer>
  mediaType: string
}

type Failure = Exclude<ServedReply<unknown>, { kind: 'ready' }>

/** What a person is told when a file operation did not answer. */
export function fileFailureText(reply: Failure, what: string): string {
  if (reply.kind === 'unavailable') return 'No workspace is set for this deployment, so there are no files to work with.'
  if (reply.kind === 'denied') return `You may not ${what}.`
  if (reply.kind === 'pending') return `To ${what} you must confirm it first.`
  return `Could not ${what} (${reply.code}).`
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000))
  }
  return btoa(binary)
}

/** List the entries of one folder; the empty path is the workspace root. */
export async function listFolder(path: string): Promise<ServedReply<WorkspaceEntry[]>> {
  const reply = await callServed('workspace.files.list', path ? { path } : {}, listSchema)
  if (reply.kind !== 'ready') return reply
  const entries = reply.result.value.entries.map((entry) => ({
    name: path ? `${path}/${entry.name}` : entry.name,
    isDir: entry.kind === 'directory',
    size: entry.size,
    modified: entry.modified_at,
  }))
  return { kind: 'ready', result: entries }
}

export async function readWorkspaceFile(path: string): Promise<ServedReply<WorkspaceFile>> {
  const reply = await callServed('workspace.files.read', { path }, readSchema)
  if (reply.kind !== 'ready') return reply
  const binary = atob(reply.result.value.content_base64)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return { kind: 'ready', result: { bytes, mediaType: reply.result.value.media_type } }
}

export function writeWorkspaceFile(path: string, content: Uint8Array | string): Promise<ServedReply<unknown>> {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content
  return callServed('workspace.files.write', { path, content_base64: toBase64(bytes) }, writeSchema, {
    idempotencyKey: crypto.randomUUID(),
  })
}

export function deleteWorkspaceFile(path: string): Promise<ServedReply<unknown>> {
  return callServed('workspace.files.delete', { path }, deleteSchema, { idempotencyKey: crypto.randomUUID() })
}
