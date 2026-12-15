/**
 * @file gallery.ts
 * @description Gallery served read (OVERSTORY-APPS-R055.1): the embedding gallery's items
 * come from the served arbora `memory.list` operation and nothing else. The adapter
 * projects each served entry into one gallery item and folds every refusal into the
 * shared labelled served states; an entry whose value carries no finite numeric
 * embedding is counted unplaced and never gets an invented vector.
 */
import { z } from 'zod'
import { callServed, TRANSPORT_FAILURE, type ServedReply } from './served'

/** The served arbora operation the gallery reads. */
export const GALLERY_MEMORY_LIST_OP = 'memory.list'

/** One bounded page: the gallery shows this page only and claims no rest. */
export const GALLERY_PAGE_LIMIT = 200

// zod v4: z.number() refuses NaN and the infinite values, so the
// projection only accepts finite embedding components.
const embeddingSchema = z.array(z.number()).min(1)

const entrySchema = z
  .object({
    key: z.string().min(1),
    value: z.record(z.string(), z.unknown()).nullish(),
  })
  .loose()

/** The served reply shape this adapter accepts: `value.entries` must be present. */
export const galleryReplySchema = z
  .object({
    value: z.object({ entries: z.array(entrySchema) }).loose(),
  })
  .loose()

type GalleryReply = z.infer<typeof galleryReplySchema>

/** The item kinds a gallery cell can carry; an entry without a known kind reads as a memory. */
export type GalleryItemKind = 'memory' | 'document' | 'media'

/** One projected gallery item. `embedding` is null when the served value carries none. */
export interface GalleryItem {
  readonly id: string
  readonly kind: GalleryItemKind
  readonly label: string
  readonly preview: string
  readonly thumbnail: string | null
  readonly embedding: readonly number[] | null
}

/** The projected page: placed candidates and the honest unplaced count. */
export interface GalleryRead {
  readonly items: readonly GalleryItem[]
  readonly unplacedCount: number
}

function kindOf(raw: unknown): GalleryItemKind {
  return raw === 'document' || raw === 'media' ? raw : 'memory'
}

function embeddingOf(raw: unknown): readonly number[] | null {
  const parsed = embeddingSchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

function textOf(value: Record<string, unknown> | null | undefined, fields: readonly string[]): string | null {
  for (const field of fields) {
    const candidate = value?.[field]
    if (typeof candidate === 'string' && candidate.trim().length > 0) return candidate.trim()
  }
  return null
}

/** Project one served entry; the label falls back to the entry key, never to invented copy. */
export function projectGalleryEntry(entry: { key: string; value?: Record<string, unknown> | null }): GalleryItem {
  const value = entry.value ?? null
  const label = textOf(value, ['title', 'label', 'name']) ?? entry.key
  return {
    id: entry.key,
    kind: kindOf(value?.kind),
    label: label.slice(0, 120),
    preview: (textOf(value, ['text', 'preview', 'content']) ?? '').slice(0, 280),
    thumbnail: typeof value?.thumbnail === 'string' && value.thumbnail.length > 0 ? value.thumbnail : null,
    embedding: embeddingOf(value?.embedding),
  }
}

/** Project a validated served reply into the gallery page. */
export function projectGalleryReply(reply: GalleryReply): GalleryRead {
  const items = reply.value.entries.map((entry) => projectGalleryEntry(entry))
  return { items, unplacedCount: items.filter((item) => item.embedding === null).length }
}

export interface FetchGalleryOptions {
  readonly namespace?: string
  readonly signal?: AbortSignal
}

/** Read the gallery page through the served `memory.list` operation. */
export async function fetchGalleryItems(options: FetchGalleryOptions = {}): Promise<ServedReply<GalleryRead>> {
  const reply = await callServed(
    GALLERY_MEMORY_LIST_OP,
    { namespace: options.namespace ?? 'default', scope: 'principal', limit: GALLERY_PAGE_LIMIT },
    galleryReplySchema,
    { signal: options.signal },
  )
  if (reply.kind !== 'ready') return reply
  // The projection parses the reply itself: a reply whose entries array is missing or
  // malformed is a labelled transport failure even when a transport handed it over.
  const parsed = galleryReplySchema.safeParse(reply.result)
  if (!parsed.success) return { kind: 'error', code: TRANSPORT_FAILURE }
  return { kind: 'ready', result: projectGalleryReply(parsed.data) }
}
