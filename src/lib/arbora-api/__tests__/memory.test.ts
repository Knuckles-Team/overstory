// spec: OVERSTORY-API-R012
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deleteMemory, listMemories, writeMemory } from '../memory'

const meta = { registry_digest: 'digest', api_version: 'v1' }
const session = { authenticated: true, csrf_token: 'csrf-secret' }

afterEach(() => vi.unstubAllGlobals())

function stubOperation(result: unknown) {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => session })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ ok: true, result, meta }) })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

describe('Arbora memory operations', () => {
  it('writes through memory.write with the key, value and an idempotency key', async () => {
    const fetcher = stubOperation({ value: { content: 'a' }, version: 1 })
    await writeMemory('mem_1', { content: 'a' })
    const [url, init] = fetcher.mock.calls[1] as [string, RequestInit]
    expect(url).toBe('/api/v1/ops/memory.write')
    expect(JSON.parse(String(init.body))).toEqual({ key: 'mem_1', value: { content: 'a' } })
    expect((init.headers as Record<string, string>)['Idempotency-Key']).toBeTruthy()
  })

  it('deletes through memory.delete', async () => {
    const fetcher = stubOperation({ deleted: true })
    await deleteMemory('mem_1')
    const [url, init] = fetcher.mock.calls[1] as [string, RequestInit]
    expect(url).toBe('/api/v1/ops/memory.delete')
    expect(JSON.parse(String(init.body))).toEqual({ key: 'mem_1' })
  })

  it('lists every page, and an entry of another program keeps the list readable', async () => {
    const pages = [
      { entries: [{ key: 'a', value: { content: 'one', created_at: '2026-01-02', extra: 1 } }], next_cursor: 'c' },
      {
        entries: [
          { key: 'b', value: { fact: 'two' } },
          { key: 'c', value: 'three' },
        ],
        next_cursor: null,
      },
    ]
    const sent: unknown[] = []
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (url === '/auth/session') return Response.json(session)
      sent.push(JSON.parse(String(init.body)))
      return Response.json({ ok: true, result: { value: pages[sent.length - 1] }, meta })
    })
    const [first, second, third] = await listMemories()
    expect(sent).toEqual([{ limit: 200 }, { limit: 200, cursor: 'c' }])
    expect(first).toMatchObject({ id: 'a', content: 'one', created_at: '2026-01-02', stored: { extra: 1 } })
    expect(second).toMatchObject({ content: '{"fact":"two"}', importance: 0.5, tags: [], created_at: null })
    expect(third.content).toBe('three')
  })
})
