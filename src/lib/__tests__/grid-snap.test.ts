// spec: OVERSTORY-APPS-R055.2
/**
 * @file grid-snap.test.ts
 * @description Proof of the grid-snap cell assignment (OVERSTORY-APPS-R055.2): one
 * placement per item, row-major order, identical embeddings in consecutive cells,
 * determinism for the same input, and the typed refusal for every malformed input.
 */
import { describe, expect, it } from 'vitest'

import { assignGridSnap, GridSnapError, gridWidth, type GridSnapItem } from '@/lib/grid-snap'

function fixture(): GridSnapItem[] {
  return [
    { id: 'twin-a', embedding: [1, 2, 3] },
    { id: 'twin-b', embedding: [1, 2, 3] },
    { id: 'far-1', embedding: [9, -4, 0.5] },
    { id: 'far-2', embedding: [-7, 8, 2] },
    { id: 'far-3', embedding: [3, 3, -9] },
    { id: 'far-4', embedding: [-2, -8, 6] },
    { id: 'far-5', embedding: [5, 1, -3] },
    { id: 'far-6', embedding: [-9, 6, 1] },
    { id: 'far-7', embedding: [0.25, -0.5, 7.5] },
  ]
}

function cellKey(row: number, column: number): string {
  return `${row}:${column}`
}

describe('assignGridSnap', () => {
  it('bijection_determinism_neighbours_and_refusals', () => {
    const items = fixture()

    // One placement per item, each in its own cell of the tidy grid.
    const placements = assignGridSnap(items)
    expect(placements).toHaveLength(items.length)
    const keys = placements.map((placement) => cellKey(placement.row, placement.column))
    expect(new Set(keys).size).toBe(keys.length)
    // Row-major prefix: with 9 items the grid is 3 columns wide and fills rows 0..2.
    expect(placements.map((p) => p.row * 3 + p.column)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    expect(new Set(placements.map((p) => p.id))).toEqual(new Set(items.map((item) => item.id)))

    // Determinism: the same input gives the same placement, option included.
    expect(assignGridSnap(items)).toEqual(placements)
    const withColumns = assignGridSnap(items, { columns: 4 })
    expect(assignGridSnap(items, { columns: 4 })).toEqual(withColumns)
    // The requested columns are clamped to the item count, so the grid stays tidy.
    expect(withColumns.map((p) => p.column)).toEqual([0, 1, 2, 3, 0, 1, 2, 3, 0])

    // Identical embeddings always occupy consecutive cells.
    const indexOf = (id: string): number => placements.findIndex((placement) => placement.id === id)
    expect(Math.abs(indexOf('twin-a') - indexOf('twin-b'))).toBe(1)
    const twins = assignGridSnap(fixture(), { columns: 4 })
    const twinIndexOf = (id: string): number => twins.findIndex((placement) => placement.id === id)
    expect(Math.abs(twinIndexOf('twin-a') - twinIndexOf('twin-b'))).toBe(1)

    // Empty and single-item layouts.
    expect(assignGridSnap([])).toEqual([])
    expect(assignGridSnap([{ id: 'solo', embedding: [0] }])).toEqual([{ id: 'solo', row: 0, column: 0 }])

    // The width helper agrees with the assignment.
    expect(gridWidth(9)).toBe(3)
    expect(gridWidth(0)).toBe(0)
    expect(gridWidth(9, { columns: 20 })).toBe(9)

    // Malformed input raises the typed error, never a partial grid.
    expect(() =>
      assignGridSnap([
        { id: 'a', embedding: [1, 2] },
        { id: 'b', embedding: [1] },
      ]),
    ).toThrow(GridSnapError)
    expect(() => assignGridSnap([{ id: 'a', embedding: [Number.NaN] }])).toThrow(GridSnapError)
    expect(() => assignGridSnap([{ id: 'a', embedding: [Number.POSITIVE_INFINITY] }])).toThrow(GridSnapError)
    expect(() =>
      assignGridSnap([
        { id: 'dup', embedding: [1] },
        { id: 'dup', embedding: [2] },
      ]),
    ).toThrow(GridSnapError)
    expect(() => assignGridSnap([{ id: '', embedding: [1] }])).toThrow(GridSnapError)
    expect(() => assignGridSnap([{ id: 'a', embedding: [] }])).toThrow(GridSnapError)
    expect(() => assignGridSnap(fixture(), { columns: 0 })).toThrow(GridSnapError)
    expect(() => assignGridSnap(fixture(), { columns: 1.5 })).toThrow(GridSnapError)
    expect(() => assignGridSnap(fixture(), { columns: Number.NaN })).toThrow(GridSnapError)
    expect(() => assignGridSnap(fixture(), { columns: -2 })).toThrow(GridSnapError)
  })

  it('keeps identical embeddings consecutive in a larger set', () => {
    const twins: GridSnapItem[] = [
      { id: 't1', embedding: [4, 4, 4] },
      { id: 't2', embedding: [4, 4, 4] },
      { id: 't3', embedding: [4, 4, 4] },
      { id: 'x1', embedding: [-9, 9, -9] },
      { id: 'x2', embedding: [9, -9, 9] },
      { id: 'x3', embedding: [0.5, 0.5, -0.5] },
      { id: 'x4', embedding: [-0.5, -0.5, 0.5] },
      { id: 'x5', embedding: [7, 0, -7] },
      { id: 'x6', embedding: [-7, 7, 0] },
      { id: 'x7', embedding: [2, -2, 2] },
      { id: 'x8', embedding: [-2, 2, -2] },
      { id: 'x9', embedding: [5, 5, 5] },
    ]
    const placements = assignGridSnap(twins)
    expect(placements).toHaveLength(twins.length)
    expect(new Set(placements.map((p) => `${p.row}:${p.column}`)).size).toBe(twins.length)
    // The identical triple occupies three consecutive cells.
    const order = (id: string): number => placements.findIndex((p) => p.id === id)
    expect(Math.abs(order('t1') - order('t2'))).toBe(1)
    expect(Math.abs(order('t2') - order('t3'))).toBe(1)
    // The assignment is deterministic for the same input.
    expect(assignGridSnap(twins)).toEqual(placements)
  })
})
