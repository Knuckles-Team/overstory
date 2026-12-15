/**
 * @file grid-snap.ts
 * @description Grid-snap cell assignment (OVERSTORY-APPS-R055.2): a pure layout module
 * that gives every embedding-bearing item exactly one cell of a tidy grid, so items
 * that encode alike sit next to each other.
 *
 * The module implements the arbora-city grid-snap contract: a tie-aware median split of
 * the embedding space, snapped to the grid row-major. Identical embeddings always
 * occupy consecutive cells, the assignment is a bijection (one item per cell) and it is
 * deterministic for the same input. Malformed input raises {@link GridSnapError}.
 *
 * Dependency note: the grid-snap module belongs to arbora-city and arrives as the
 * `@knuckles-team/arbora-city` package. It is not published yet (the published package
 * carries no grid-snap module), so this repository carries the contract implementation
 * and cuts the import over to the package when it publishes — a hard cutover, with no
 * compatibility shim.
 */

/** One item to place: a stable id and its embedding vector. */
export interface GridSnapItem {
  readonly id: string
  readonly embedding: readonly number[]
}

/** Optional layout knobs. `columns` bounds the grid width; the default is `ceil(sqrt(n))`. */
export interface GridSnapOptions {
  readonly columns?: number
}

/** One placed item: its id and its cell in the tidy grid. */
export interface GridSnapPlacement {
  readonly id: string
  readonly row: number
  readonly column: number
}

/** The typed error the module raises for malformed input. */
export class GridSnapError extends Error {
  constructor(message: string) {
    super(`Grid snap refused: ${message}`)
    this.name = 'GridSnapError'
  }
}

/** The grid width for `count` items: the requested columns, clamped to the item count. */
export function gridWidth(count: number, options: GridSnapOptions = {}): number {
  if (count <= 0) return 0
  const requested = options.columns
  if (requested === undefined) return Math.ceil(Math.sqrt(count))
  if (!Number.isInteger(requested) || requested < 1) {
    throw new GridSnapError(`columns must be a positive integer, got ${String(requested)}`)
  }
  return Math.min(requested, count)
}

function validate(items: readonly GridSnapItem[]): number {
  if (items.length === 0) return 0
  let dimension = -1
  const seen = new Set<string>()
  for (const [index, item] of items.entries()) {
    if (typeof item.id !== 'string' || item.id.length === 0) {
      throw new GridSnapError(`item ${index} has an empty or missing id`)
    }
    if (seen.has(item.id)) throw new GridSnapError(`duplicate id ${item.id}`)
    seen.add(item.id)
    const embedding = item.embedding
    if (embedding.length === 0) {
      throw new GridSnapError(`item ${item.id} has no embedding`)
    }
    if (dimension === -1) dimension = embedding.length
    else if (embedding.length !== dimension) {
      throw new GridSnapError(`item ${item.id} has ${embedding.length} dimensions, expected ${dimension}`)
    }
    for (const value of embedding) {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new GridSnapError(`item ${item.id} carries a non-finite embedding value`)
      }
    }
  }
  return dimension
}

/**
 * Order item indices by a tie-aware median split of the embedding space: the dimension
 * with the greatest spread is picked (ties go to the lowest dimension index), items are
 * sorted by it (stably) and split at the median. A split never cuts through a run of
 * equal values, so identical embeddings stay together and end up consecutive. A group
 * whose embeddings are all identical is returned as-is.
 */
function orderGroup(indices: number[], items: readonly GridSnapItem[], dimension: number): number[] {
  if (indices.length <= 1) return indices
  let bestDim = 0
  let bestSpread = -1
  for (let d = 0; d < dimension; d += 1) {
    let min = Infinity
    let max = -Infinity
    for (const index of indices) {
      const value = items[index].embedding[d]
      if (value < min) min = value
      if (value > max) max = value
    }
    const spread = max - min
    if (spread > bestSpread) {
      bestSpread = spread
      bestDim = d
    }
  }
  if (bestSpread === 0) return indices // every embedding in the group is identical on every dimension
  const sorted = [...indices].sort((a, b) => items[a].embedding[bestDim] - items[b].embedding[bestDim])
  let cut = Math.ceil(sorted.length / 2)
  // Never separate a run of equal values: move the cut to the edge of the run it lands in,
  // choosing the edge closer to the median so the halves stay balanced.
  if (cut > 0 && cut < sorted.length) {
    const pivot = items[sorted[cut]].embedding[bestDim]
    if (items[sorted[cut - 1]].embedding[bestDim] === pivot) {
      let start = cut
      while (start > 0 && items[sorted[start - 1]].embedding[bestDim] === pivot) start -= 1
      let end = cut
      while (end < sorted.length - 1 && items[sorted[end + 1]].embedding[bestDim] === pivot) end += 1
      cut = cut - start <= end + 1 - cut ? start : end + 1
    }
  }
  if (cut === 0 || cut === sorted.length) return indices // the whole group is one equal run
  return [...orderGroup(sorted.slice(0, cut), items, dimension), ...orderGroup(sorted.slice(cut), items, dimension)]
}

/**
 * Assign every item to exactly one cell of a tidy grid. The placements fill the grid
 * row-major (one item per cell, no two items share a cell) and identical embeddings
 * occupy consecutive cells. Raises {@link GridSnapError} for malformed input.
 */
export function assignGridSnap(items: readonly GridSnapItem[], options: GridSnapOptions = {}): GridSnapPlacement[] {
  validate(items)
  const width = gridWidth(items.length, options)
  if (items.length === 0) return []
  const ordered = orderGroup(
    items.map((_, index) => index),
    items,
    items[0].embedding.length,
  )
  return ordered.map((index, position) => ({
    id: items[index].id,
    row: Math.floor(position / width),
    column: position % width,
  }))
}
