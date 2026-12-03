/**
 * A fake of the Arbora `memory.files.*` seam for the memory file tests. It
 * follows the served shapes: heads on list, content plus head on read, and the
 * tagged outcomes on save. It records each operation request it receives.
 */
import { vi } from 'vitest'
import { sha256Hex } from '@/lib/memory-files'

export interface FakeRequest {
  op: string
  body: Record<string, unknown>
  headers: Record<string, string>
}

export interface FakeDoc {
  text: string
  revision: number
  syncState?: string
  committedAt?: string
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const envelope = (result: unknown) => json({ ok: true, result, meta: { registry_digest: 'd', api_version: '1' } })

export async function headOf(docId: string, doc: FakeDoc) {
  return {
    doc_id: docId,
    revision: doc.revision,
    content_digest: await sha256Hex(doc.text),
    content_len: doc.text.length,
    ...(doc.syncState ? { sync_state: doc.syncState } : {}),
    ...(doc.committedAt ? { committed_at: doc.committedAt } : {}),
  }
}

export interface FakeSeam {
  docs: Map<string, FakeDoc>
  retained: Map<string, FakeDoc>
  requests: FakeRequest[]
  /** Every URL the browser fetched, operation or not. */
  urls: string[]
  /** Operation ids answered with a registered refusal envelope. */
  refuse: Map<string, { code: string; details?: Record<string, unknown> }>
  /** Operation ids the host does not serve at all. */
  absent: Set<string>
}

export function installMemoryFilesSeam(docs: Record<string, FakeDoc> = {}): FakeSeam {
  const seam: FakeSeam = {
    docs: new Map(Object.entries(docs)),
    retained: new Map(),
    requests: [],
    urls: [],
    refuse: new Map(),
    absent: new Set(),
  }
  global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    seam.urls.push(url)
    if (url === '/auth/session') return json({ authenticated: true, csrf_token: 'csrf' })
    const op = url.replace('/api/v1/ops/', '')
    const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
    seam.requests.push({ op, body, headers: (init?.headers ?? {}) as Record<string, string> })
    if (seam.absent.has(op)) return new Response('{}', { status: 404 })
    const refusal = seam.refuse.get(op)
    if (refusal) {
      const error = {
        code: refusal.code,
        source: 'arbora',
        message: 'refused',
        retryable: false,
        details: refusal.details,
      }
      return json({ ok: false, error, meta: { registry_digest: 'd', api_version: '1' } }, 403)
    }
    if (op === 'memory.files.list') {
      const heads = await Promise.all([...seam.docs].map(([id, doc]) => headOf(id, doc)))
      return envelope({ value: { heads, next_cursor: null } })
    }
    if (op === 'memory.files.read') {
      const id = String(body.doc_id)
      const wanted = body.revision
      const doc = typeof wanted === 'number' ? seam.retained.get(id) : seam.docs.get(id)
      if (!doc) return envelope({ value: { content: '', head: await headOf(id, { text: '', revision: 0 }) } })
      return envelope({ value: { content: doc.text, head: await headOf(id, doc) } })
    }
    if (op === 'memory.files.save') return envelope({ value: await save(seam, body) })
    return new Response('{}', { status: 404 })
  }) as unknown as typeof fetch
  return seam
}

async function save(seam: FakeSeam, body: Record<string, unknown>) {
  const id = String(body.doc_id)
  const head = seam.docs.get(id)
  if (id.startsWith('denied/')) return { outcome: 'refused' }
  const text = String(body.content ?? '')
  if (body.action === 'resolve') {
    const kept = seam.docs.get(id) ?? { text: '', revision: 0 }
    return { outcome: 'resolved', head: await headOf(id, kept), materialized: true }
  }
  if ((head?.revision ?? null) !== (body.expected_revision ?? null)) {
    seam.retained.set(id, { text, revision: (head?.revision ?? 0) + 1 })
    return {
      outcome: 'conflict_retained',
      candidate_revision: (head?.revision ?? 0) + 1,
      head: await headOf(id, head ?? { text: '', revision: 0 }),
    }
  }
  const next = { text, revision: (head?.revision ?? 0) + 1, committedAt: '2026-12-03T10:00:00Z' }
  seam.docs.set(id, next)
  return { outcome: 'accepted', head: await headOf(id, next), materialized: true }
}
