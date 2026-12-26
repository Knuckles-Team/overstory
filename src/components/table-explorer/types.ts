/** Types shared by the panes of the table explorer. */
export type { CatalogColumn, CatalogRelation, CatalogSchema } from '@/lib/arbora-api/catalog'

/** Identifies one relation within the tree — the unit `ColumnDetailPanel`/`TryItPanel`
 * operate on once a user drills into it. */
export interface RelationRef {
  schema: string
  table: string
}

/** A bucketed length histogram entry (`ColumnDetailPanel`'s stats pass). */
export interface LengthBucket {
  bucket: string
  count: number
}

/** The statistics of one column, read when a person selects it. */
export interface ColumnStats {
  rowCount: number | null
  distinctCount: number | null
  distinctRatio: number | null
  sampleValues: string[]
  lengthHistogram: LengthBucket[]
}

export type LoadState<T> =
  { status: 'idle' } | { status: 'loading' } | { status: 'loaded'; data: T } | { status: 'error'; message: string }
