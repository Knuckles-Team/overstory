// spec: OVERSTORY-APPS-R055.1
/**
 * @file gallery.test.ts
 * @description Proof of the gallery served read (OVERSTORY-APPS-R055.1): served
 * `memory.list` entries project to gallery items, entries without a finite embedding
 * are counted unplaced, and every refusal folds into its labelled state.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ArboraApiError, invoke } from '@/lib/arbora-api/invoke'
import {
  fetchGalleryItems,
  GALLERY_MEMORY_LIST_OP,
  GALLERY_PAGE_LIMIT,
  projectGalleryEntry,
} from '@/lib/arbora-api/gallery'
import { TRANSPORT_FAILURE } from '@/lib/arbora-api/served'

vi.mock('@/lib/arbora-api/invoke', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/arbora-api/invoke')>()
  return { ...actual, invoke: vi.fn() }
})

const invokeMock = vi.mocked(invoke)

const readyReply = {
  value: {
    entries: [
      {
        key: 'doc-1',
        value: {
          title: 'Alpha doc',
          kind: 'document',
          text: 'The served body text.',
          embedding: [0.1, 0.2, 0.3],
          thumbnail: 'https://images.example.invalid/t.png',
        },
      },
      { key: 'mem-1', value: { text: 'A plain memory.' } },
      { key: 'media-1', value: { kind: 'media', embedding: [0.5, 0.25] } },
    ],
  },
}

describe('fetchGalleryItems', () => {
  beforeEach(() => {
    invokeMock.mockReset()
  })

  it('served_entries_project_and_refusals_stay_labelled', async () => {
    invokeMock.mockResolvedValue(readyReply)

    const reply = await fetchGalleryItems()

    expect(reply.kind).toBe('ready')
    if (reply.kind !== 'ready') return
    // The read names the served operation and asks for one bounded page.
    expect(invokeMock.mock.calls[0]?.[0]).toBe(GALLERY_MEMORY_LIST_OP)
    expect(invokeMock.mock.calls[0]?.[1]).toEqual({
      namespace: 'default',
      scope: 'principal',
      limit: GALLERY_PAGE_LIMIT,
    })
    // Projection: kind, label and embedding come from the served value; the label of an
    // entry without a title falls back to its key, never to invented copy.
    expect(reply.result.items).toHaveLength(3)
    expect(reply.result.items[0]).toMatchObject({
      id: 'doc-1',
      kind: 'document',
      label: 'Alpha doc',
      preview: 'The served body text.',
      thumbnail: 'https://images.example.invalid/t.png',
    })
    expect(reply.result.items[0]?.embedding).toEqual([0.1, 0.2, 0.3])
    expect(reply.result.items[1]).toMatchObject({ id: 'mem-1', kind: 'memory', label: 'mem-1', embedding: null })
    expect(reply.result.items[2]).toMatchObject({ id: 'media-1', kind: 'media', label: 'media-1' })
    // An entry without an embedding is counted unplaced; no vector is invented for it.
    expect(reply.result.unplacedCount).toBe(1)

    // A custom namespace reaches the operation unchanged.
    invokeMock.mockClear()
    await fetchGalleryItems({ namespace: 'notes' })
    expect(invokeMock.mock.calls[0]?.[1]).toMatchObject({ namespace: 'notes' })

    // A reply without the entries array, or with a malformed one, is a labelled
    // transport failure, never an empty success.
    invokeMock.mockResolvedValue({ value: {} })
    expect(await fetchGalleryItems()).toMatchObject({ kind: 'error', code: TRANSPORT_FAILURE })
    invokeMock.mockResolvedValue({ value: { entries: 'nope' } })
    expect(await fetchGalleryItems()).toMatchObject({ kind: 'error', code: TRANSPORT_FAILURE })

    // An unavailable and a denied answer keep their labelled states.
    invokeMock.mockRejectedValue(new ArboraApiError('HTTP_UNAVAILABLE', 503, true, {}))
    expect(await fetchGalleryItems()).toMatchObject({ kind: 'unavailable', code: 'HTTP_UNAVAILABLE' })
    invokeMock.mockRejectedValue(new ArboraApiError('UNAUTHENTICATED', 401, false, {}))
    expect(await fetchGalleryItems()).toMatchObject({ kind: 'denied', code: 'UNAUTHENTICATED' })
  })

  it('counts a non-finite embedding as unplaced', async () => {
    invokeMock.mockResolvedValue({
      value: { entries: [{ key: 'odd', value: { embedding: [0.1, Number.NaN] } }] },
    })
    const reply = await fetchGalleryItems()
    expect(reply.kind).toBe('ready')
    if (reply.kind !== 'ready') return
    expect(reply.result.items[0]?.embedding).toBeNull()
    expect(reply.result.unplacedCount).toBe(1)
  })

  it('projectGalleryEntry keeps served values and refuses to invent them', () => {
    expect(projectGalleryEntry({ key: 'k', value: { label: '  Named  ' } })).toMatchObject({
      id: 'k',
      kind: 'memory',
      label: 'Named',
      preview: '',
      thumbnail: null,
      embedding: null,
    })
    expect(projectGalleryEntry({ key: 'k', value: { kind: 'nonsense' } })).toMatchObject({ kind: 'memory' })
    expect(projectGalleryEntry({ key: 'k', value: {} })).toMatchObject({ label: 'k' })
  })
})
