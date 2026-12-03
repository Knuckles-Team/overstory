// spec: OVERSTORY-CITYHOST-R007.3
import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useIsolationBoundary } from '../route-isolation'

describe('route isolation boundary', () => {
  const assign = vi.fn()
  const original = window.location

  beforeEach(() => {
    assign.mockClear()
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { pathname: '/chat', search: '', hash: '', assign },
    })
  })
  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: original })
  })

  function walk(...paths: string[]) {
    const view = renderHook(
      ({ at }) => {
        useIsolationBoundary(at)
      },
      { initialProps: { at: paths[0] } },
    )
    for (const path of paths.slice(1)) {
      const url = new URL(path, 'https://app.invalid')
      Object.assign(window.location, { pathname: url.pathname, search: url.search, hash: '' })
      view.rerender({ at: path })
    }
  }

  it('crossing_the_isolation_boundary_reloads_the_document', () => {
    walk('/chat', '/apps/city')
    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith('/apps/city')

    assign.mockClear()
    walk('/apps/city', '/atlas')
    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith('/atlas')

    assign.mockClear()
    walk('/chat', '/atlas')
    expect(assign).not.toHaveBeenCalled()
  })
})
