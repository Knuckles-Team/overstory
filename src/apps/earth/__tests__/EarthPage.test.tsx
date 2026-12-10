/**
 * @file EarthPage.test.tsx
 * @description The earth page (OVERSTORY-EARTH-R004): the globe is built in
 * the page's own container, a renderer that cannot start says so by name,
 * and a server whose arbora does not serve the world family shows that
 * state instead of an empty planet (OVERSTORY-EARTH-R002.1).
 */
// spec: OVERSTORY-EARTH-R004
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { loadCesiumMock, invokeMock } = vi.hoisted(() => ({ loadCesiumMock: vi.fn(), invokeMock: vi.fn() }))

vi.mock('../cesiumLoader', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../cesiumLoader')>()
  return { ...actual, loadCesium: loadCesiumMock }
})

vi.mock('@/lib/arbora-api/invoke', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/arbora-api/invoke')>()
  return { ...actual, invoke: invokeMock }
})

import { ArboraApiError } from '@/lib/arbora-api/invoke'
import EarthPage from '../components/EarthPage'
import { WORLD_NOT_SERVED } from '../transport'

/** A namespace double whose Viewer either records its container or throws. */
function cesiumDouble(viewer: (container: unknown) => void) {
  return {
    buildModuleUrl: (path: string) => `/earth-kit/cesium/${path}`,
    TileMapServiceImageryProvider: { fromUrl: () => Promise.resolve({}) },
    ImageryLayer: { fromProviderAsync: () => ({}) },
    Viewer: function Viewer(container: unknown) {
      viewer(container)
      return { destroy: () => undefined }
    },
  }
}

afterEach(() => {
  cleanup()
  loadCesiumMock.mockReset()
  invokeMock.mockReset()
})

describe('the earth page (R004)', () => {
  it('the_globe_mounts_in_the_page_container', async () => {
    const containers: unknown[] = []
    loadCesiumMock.mockResolvedValue(cesiumDouble((container) => containers.push(container)))
    render(<EarthPage />)
    await waitFor(() => {
      expect(containers).toHaveLength(1)
    })
    expect(containers[0]).toBe(screen.getByLabelText('Globe'))
    expect(screen.queryByText(/globe renderer is unavailable/)).toBeNull()
  })

  it('a_renderer_that_cannot_start_says_so_by_name', async () => {
    loadCesiumMock.mockResolvedValue(
      cesiumDouble(() => {
        throw new Error('WebGL is not supported')
      }),
    )
    render(<EarthPage />)
    expect(await screen.findByText(/globe renderer is unavailable/)).toBeTruthy()
  })

  it('a_chunk_that_cannot_load_says_so_by_name', async () => {
    loadCesiumMock.mockResolvedValue(null)
    render(<EarthPage />)
    expect(await screen.findByText(/globe renderer is unavailable/)).toBeTruthy()
  })

  // spec: OVERSTORY-EARTH-R002.1
  it('an_arbora_without_the_world_family_shows_the_not_served_state', async () => {
    loadCesiumMock.mockResolvedValue(null)
    invokeMock.mockRejectedValue(new ArboraApiError('UNKNOWN_OP', 404, false, { op: 'world.nearby' }))
    render(<EarthPage />)
    await userEvent.click(screen.getByRole('button', { name: 'Run' }))
    expect(await screen.findByText(WORLD_NOT_SERVED)).toBeTruthy()
    expect(screen.queryByText(/reports no facts/)).toBeNull()
  })
})
