import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ConfigurationView from '@/components/views/ConfigurationView'
import { callServed } from '@/lib/arbora-api/served'

vi.mock('@/lib/arbora-api/served', async (original) => ({
  ...(await original<typeof import('@/lib/arbora-api/served')>()),
  callServed: vi.fn(),
}))

const settings = [
  { key: 'LOG_LEVEL', current: 'INFO', default: 'WARNING' },
  { key: 'API_KEY', current: '***', default: null, secret: true },
  { key: 'HEADERS', current: { authorization: '***' }, default: {} },
  { key: 'OIDC_ISSUER', current: null, default: null, set_on_host: true },
]

function serve() {
  vi.mocked(callServed).mockImplementation((_op, params) =>
    Promise.resolve({
      kind: 'ready',
      result:
        (params as { view: string }).view === 'schema'
          ? { value: { settings } }
          : { value: { groups: { Logging: ['LOG_LEVEL'] } } },
    } as never),
  )
}

describe('settings page', () => {
  beforeEach(() => {
    vi.mocked(callServed).mockReset()
  })

  // spec: OVERSTORY-API-R012.8
  it('shows each setting by section and names hidden values as hidden', async () => {
    serve()
    render(<ConfigurationView />)
    expect(await screen.findByText('Logging')).toBeTruthy()
    expect(screen.getByText('Other')).toBeTruthy()
    expect(screen.getByTestId('setting-API_KEY').textContent).toContain('Value: hidden')
    expect(screen.getByTestId('setting-HEADERS').textContent).toContain('{"authorization":"hidden"}')
    expect(screen.getByTestId('setting-OIDC_ISSUER').textContent).toContain('set on the host')
    expect(document.body.textContent).not.toContain('***')
  })

  it('narrows the list by search', async () => {
    serve()
    render(<ConfigurationView />)
    fireEvent.change(await screen.findByRole('textbox', { name: 'Search settings' }), { target: { value: 'log_' } })
    expect(screen.getByTestId('setting-LOG_LEVEL')).toBeTruthy()
    expect(screen.queryByTestId('setting-API_KEY')).toBeNull()
  })

  it('shows an unserved operation as unavailable', async () => {
    vi.mocked(callServed).mockResolvedValue({ kind: 'unavailable' } as never)
    render(<ConfigurationView />)
    expect(await screen.findByText(/is not served yet/)).toBeTruthy()
  })
})
