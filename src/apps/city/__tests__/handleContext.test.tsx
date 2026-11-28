/**
 * @file handleContext.test.tsx
 * @description The city handle context tests (OVERSTORY-CITYHOST-R003, R005).
 */
// spec: OVERSTORY-CITYHOST-R003, OVERSTORY-CITYHOST-R005
import { describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { CityHandleContext, useCityHandle, type CityHandle } from '../handleContext'

describe('city handle context', () => {
  it('useCityHandle throws outside the provider', () => {
    expect(() => renderHook(() => useCityHandle())).toThrow(
      'useCityHandle must be used within CityHandleContext.Provider',
    )
  })

  it('useCityHandle returns the handle inside the provider', () => {
    const mockHandle: CityHandle = {
      dispatch: vi.fn(),
      getState: vi.fn(),
      getPerf: vi.fn(),
      dispose: vi.fn(),
    }

    const { result } = renderHook(
      () => useCityHandle(),
      {
        wrapper: ({ children }) => (
          <CityHandleContext.Provider value={mockHandle}>
            {children}
          </CityHandleContext.Provider>
        ),
      },
    )

    expect(result.current).toBe(mockHandle)
  })
})
