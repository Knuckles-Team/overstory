import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { EditorCompatibilityPanel } from '@/components/views/EditorCompatibilityPanel'
import { renderWithProviders } from '@/__tests__/fixtures'
import { admitExtension, editorEvidence, readEditorCompatibility } from '@/lib/editor-compat'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const meta = { registry_digest: 'd', api_version: '1' }
const ok = (result: unknown) => json({ ok: true, result, meta })
const refused = (code: string, status = 403) =>
  json({ ok: false, error: { code, source: 'arbora', message: code, retryable: false }, meta }, status)

const SCOPE = { workspaceId: 'w1', sessionId: 's1' }
const MANIFEST = {
  schema_version: 1,
  editor_protocol: 'lsp-3',
  editor_version: '1.2.0',
  extensions: [{ extension_id: 'acme.fmt', version_range: '>=1,<2', capabilities: ['format'] }],
  keybinding_profiles: ['default', 'vim'],
  workspace_id: 'w1',
  session_id: 's1',
  focus_rules: [],
  reserved_shortcuts: ['ctrl+k'],
}

function serve(handlers: Record<string, (body: Record<string, unknown>) => Response>) {
  const calls: { op: string; body: Record<string, unknown> }[] = []
  global.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url === '/auth/session') return Promise.resolve(json({ authenticated: true, csrf_token: 'c' }))
    const op = url.replace('/api/v1/ops/', '')
    const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
    calls.push({ op, body })
    return Promise.resolve(handlers[op]?.(body) ?? json({}, 404))
  }) as unknown as typeof fetch
  return calls
}

describe('editor compatibility', () => {
  // spec: OVERSTORY-APPS-R001.4.1
  // spec: OVERSTORY-APPS-R034.1
  it('reads a versioned manifest scoped to the workspace and session and refuses another scope', async () => {
    const calls = serve({ 'workbench.compatibility.get': () => ok({ value: MANIFEST }) })
    const reply = await readEditorCompatibility(SCOPE)
    expect(reply.kind === 'ready' && reply.result.keybinding_profiles).toEqual(['default', 'vim'])
    expect(calls[0]?.body).toEqual({ workspace_id: 'w1', session_id: 's1' })
    serve({ 'workbench.compatibility.get': () => ok({ value: { ...MANIFEST, workspace_id: 'other' } }) })
    expect(await readEditorCompatibility(SCOPE)).toEqual({ kind: 'error', code: 'SCOPE_MISMATCH' })
    serve({ 'workbench.compatibility.get': () => ok({ value: { ...MANIFEST, schema_version: 2 } }) })
    expect((await readEditorCompatibility(SCOPE)).kind).toBe('error')
  })

  // spec: OVERSTORY-APPS-R001.4.4
  // spec: OVERSTORY-APPS-R034.4
  it('shows an incompatible extension and a denied workspace as explicit refusals', async () => {
    serve({
      'workbench.compatibility.get': () => ok({ value: MANIFEST }),
      'workbench.extensions.admit': () => refused('WORKBENCH_EXTENSION_INCOMPATIBLE', 409),
    })
    renderWithProviders(<EditorCompatibilityPanel scope={SCOPE} />)
    fireEvent.change(await screen.findByLabelText('Extension id'), { target: { value: 'acme.fmt' } })
    fireEvent.change(screen.getByLabelText('Extension version'), { target: { value: '3.0' } })
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(await screen.findByText(/This extension or version is not supported/)).toBeTruthy()
  })

  // spec: OVERSTORY-APPS-R001.4.4
  // spec: OVERSTORY-APPS-R034.4
  it('shows a denied workspace in words and no manifest', async () => {
    serve({ 'workbench.compatibility.get': () => refused('WORKBENCH_WORKSPACE_FORBIDDEN') })
    renderWithProviders(<EditorCompatibilityPanel scope={SCOPE} />)
    expect(await screen.findByText('You may not use this workspace.')).toBeTruthy()
    expect(screen.queryByTestId('editor-evidence')).toBeNull()
  })

  // spec: OVERSTORY-APPS-R001.4.4
  it('says the host names no workspace and sends no request', () => {
    const calls = serve({})
    renderWithProviders(<EditorCompatibilityPanel scope={null} />)
    expect(screen.getByText(/the host names no workspace and session/)).toBeTruthy()
    expect(calls).toEqual([])
  })

  // spec: OVERSTORY-APPS-R001.4.5
  it('records the versions, verdicts, profile and workspace without a credential', async () => {
    serve({
      'workbench.compatibility.get': () => ok({ value: MANIFEST }),
      'workbench.extensions.admit': (body) => {
        expect(Object.keys(body).sort()).toEqual([
          'editor_protocol',
          'extension_id',
          'session_id',
          'version',
          'workspace_id',
        ])
        return ok({ value: { schema_version: 1, extension_id: 'acme.fmt', version: '1.5', outcome: 'admitted' } })
      },
    })
    const manifest = await readEditorCompatibility(SCOPE)
    if (manifest.kind !== 'ready') throw new Error('expected ready')
    const verdict = await admitExtension(SCOPE, manifest.result, 'acme.fmt', '1.5')
    const evidence = editorEvidence(manifest.result, [verdict])
    expect(evidence).toMatchObject({
      editorProtocol: 'lsp-3',
      editorVersion: '1.2.0',
      manifestVersion: 1,
      workspaceId: 'w1',
      sessionId: 's1',
      verdicts: [{ extensionId: 'acme.fmt', outcome: 'admitted' }],
    })
    expect(JSON.stringify(evidence)).not.toMatch(/token|secret|password|credential/i)
    renderWithProviders(<EditorCompatibilityPanel scope={SCOPE} />)
    expect((await screen.findByTestId('editor-evidence')).textContent).toContain(
      'lsp-3 1.2.0, manifest 1, keybinding profiles: default, vim',
    )
  })
})
