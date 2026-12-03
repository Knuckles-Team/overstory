import { describe, expect, it, vi } from 'vitest'
import { isAnonymousCitySandboxRoute, isCitySandbox } from '../city-sandbox'

describe('anonymous city sandbox posture', () => {
  // spec: OVERSTORY-CITYHOST-R001.1
  it('requires an explicit development flag and a loopback origin', () => {
    expect(isCitySandbox(undefined)).toBe(false)
    expect(isCitySandbox('true')).toBe(false)
    expect(isCitySandbox('1', 'localhost')).toBe(true)
    expect(isCitySandbox('1', 'example.com')).toBe(false)
    expect(isAnonymousCitySandboxRoute('apps.city', true)).toBe(true)
    expect(isAnonymousCitySandboxRoute('knowledge.graph', true)).toBe(false)
    expect(isAnonymousCitySandboxRoute('apps.city', false)).toBe(false)
  })
})

describe('the sandbox source choice', () => {
  // spec: OVERSTORY-CITYHOST-R001.1
  it('sandbox_mounts_the_demo_source_and_never_invokes', async () => {
    const { citySourceFor } = await import('@/apps/city/components/CityPage')
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response('{}', { status: 503 }))
    const demo = citySourceFor(true, fetchImpl)
    expect(demo.kind).toBe('demo')
    expect((await demo.fleet()).length).toBeGreaterThan(0)
    await demo.layout()
    demo.close()
    expect(fetchImpl).not.toHaveBeenCalled()

    const live = citySourceFor(false, fetchImpl)
    expect(live.kind).toBe('arbora')
    live.close()
  })
})
