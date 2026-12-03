/**
 * @file CityPage.test.tsx
 * @description The city page mounts the engine with one call and disposes it
 * once (OVERSTORY-CITYHOST-R003). The engine entry is mocked so the test
 * records the mount options; the source is the real package source with a
 * spy on `close`, which only the engine's `dispose` may call.
 */
// spec: OVERSTORY-CITYHOST-R003
import { act, render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CityHandle, MountOptions } from '@knuckles-team/arbora-city/engine'

const mountCity = vi.fn()
const dispose = vi.fn()
const close = vi.fn()

vi.mock('@knuckles-team/arbora-city/engine', () => ({
  mountCity: (container: HTMLElement, options: MountOptions): CityHandle => {
    mountCity(container, options)
    return { dispose, dispatch: vi.fn(), getState: vi.fn(), getPerf: vi.fn(), on: vi.fn() } as unknown as CityHandle
  },
}))
vi.mock('@knuckles-team/arbora-city/engine/city.css', () => ({}))
vi.mock('@knuckles-team/arbora-city/source', async (importOriginal) => {
  const real = await importOriginal<typeof import('@knuckles-team/arbora-city/source')>()
  return {
    ...real,
    createArboraSource: (...args: Parameters<typeof real.createArboraSource>) => {
      const source = real.createArboraSource(...args)
      return { ...source, kind: source.kind, capabilities: source.capabilities, close }
    },
  }
})
vi.mock('@/lib/webmcp/provider', () => ({ useWebMcpToolSet: vi.fn() }))

const { default: CityPage } = await import('../components/CityPage')

describe('the city page mount (R003)', () => {
  beforeEach(() => {
    mountCity.mockClear()
    dispose.mockClear()
    close.mockClear()
    window.matchMedia = vi.fn((query: string) => ({ matches: query.includes('reduce'), media: query })) as never
  })

  it('mounts_once_and_disposes_once', () => {
    const view = render(<CityPage />)
    expect(mountCity).toHaveBeenCalledTimes(1)
    const [container, options] = mountCity.mock.calls[0] as [HTMLElement, MountOptions]
    expect(container).toBe(view.getByTestId('city-mount'))
    expect(Object.keys(options).sort()).toEqual(['kitBaseUrl', 'quality', 'reducedMotion', 'source'])
    expect(options.kitBaseUrl).toBe('/city-kit/')
    expect(options.quality).toBe('auto')
    expect(options.reducedMotion).toBe(true)
    expect(options.source.kind).toBe('arbora')

    act(() => {
      view.unmount()
    })
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(close).toHaveBeenCalledTimes(0)

    render(<CityPage />)
    expect(mountCity).toHaveBeenCalledTimes(2)
    expect((mountCity.mock.calls[1] as [HTMLElement, MountOptions])[1].source).not.toBe(options.source)
  })
})
