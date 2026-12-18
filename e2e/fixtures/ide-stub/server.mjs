// A stub of arbora's served workspace operations, for the IDE browser journey (OVERSTORY-IDE-R001.8).
// It speaks the served envelope of `POST /api/v1/ops/<op>` and the browser session of `GET /auth/session`, keeps
// workspaces and files in memory and implements only what the journey needs. It opens no channel: `workspace.channel.open`
// answers `CAPABILITY_ABSENT` (or the trust and elevation refusals), so a real workspace host and arbora's workspace
// operations (ARBORA-OPS-R996) are still needed for the full served proof.
import { createServer } from 'node:http'

const port = Number(process.argv[2] ?? process.env.IDE_STUB_PORT ?? 39200)
const CSRF = 'ide-stub-csrf'
const META = { registry_digest: 'ide-stub', api_version: '1' }

const workspace = (id, repository, trust, extra = {}) => ({
  schema_version: 1,
  id,
  tenant: 'local',
  repository,
  branch: 'main',
  revision: 'r1',
  location: 'local',
  state: 'Ready',
  trust,
  provider: 'host',
  environment: { source: 'none', status: 'ready', versions: {} },
  secret_refs: [],
  denied: [],
  rev: '1',
  updated_at: '2026-12-17T00:00:00Z',
  ...extra,
})

const state = {
  workspaces: new Map([
    ['w-main', workspace('w-main', 'acme/widgets', 'Trusted')],
    ['w-untrusted', workspace('w-untrusted', 'acme/unknown', 'Untrusted')],
    ['w-foreign', workspace('w-foreign', 'other/shared', 'Trusted', { location: 'remote' })],
  ]),
  // The workspaces of another tenant exist but are never listed or opened.
  otherTenant: new Set(['w-theirs']),
  files: new Map([
    ['README.md', { content: '# widgets\n', rev: 1 }],
    ['src/app.ts', { content: 'export const answer = 42\n', rev: 1 }],
  ]),
  contexts: [],
  contexts_bound: 0,
}

const entry = (name, kind, file) => ({
  schema_version: 1,
  name,
  kind,
  size: file ? file.content.length : 0,
  mtime_ns: 0,
  rev: file ? String(file.rev) : '0',
  secret_hint: false,
  link_target: null,
})

class Refusal extends Error {
  constructor(code, status = 403, details = {}) {
    super(code)
    this.code = code
    this.status = status
    this.details = details
  }
}

const isAnonymous = (req) => /(?:^|;\s*)ide-anonymous=1/.test(req.headers.cookie ?? '')

function visible(id) {
  const ws = state.workspaces.get(id)
  if (!ws) throw new Refusal('WORKSPACE_NOT_FOUND', 404)
  return ws
}

function listDir(path) {
  const prefix = path === '' || path === '.' ? '' : `${path.replace(/\/$/, '')}/`
  const seen = new Map()
  for (const [name, file] of state.files) {
    if (!name.startsWith(prefix)) continue
    const rest = name.slice(prefix.length)
    const [head, ...tail] = rest.split('/')
    seen.set(head, tail.length ? entry(head, 'dir', null) : entry(head, 'file', file))
  }
  return [...seen.values()]
}

const operations = {
  'workspace.list': () => ({ schema_version: 1, workspaces: [...state.workspaces.values()] }),
  'workspace.open': (p) => visible(p.workspace_id),
  'workspace.get': (p) => visible(p.workspace_id),
  'workspace.capabilities.get': (p) => {
    visible(p.workspace_id)
    return {
      schema_version: 1,
      workspace_id: p.workspace_id,
      session_id: 'stub-session',
      protocol_versions: {},
      features: {},
      limits: {},
      keybinding_profiles: ['default'],
      reserved_shortcuts: [],
      focus_rules: {},
      channel_kinds: [],
    }
  },
  'workspace.trust.set': (p) => {
    const ws = visible(p.workspace_id)
    ws.trust = p.event === 'Grant' ? 'Trusted' : 'Untrusted'
    return { schema_version: 1, ok: true }
  },
  'workspace.files.list': (p) => {
    visible(p.workspace_id)
    return { schema_version: 1, entries: listDir(p.path ?? ''), next_cursor: null }
  },
  'workspace.files.stat': (p) => {
    visible(p.workspace_id)
    const file = state.files.get(p.path)
    if (!file) throw new Refusal('FILE_NOT_FOUND', 404)
    return entry(p.path.split('/').pop(), 'file', file)
  },
  'workspace.files.read': (p) => {
    visible(p.workspace_id)
    const file = state.files.get(p.path)
    if (!file) throw new Refusal('FILE_NOT_FOUND', 404)
    return {
      schema_version: 1,
      path: p.path,
      offset: 0,
      length: file.content.length,
      content: file.content,
      encoding: 'utf-8',
      binary: false,
      rev: String(file.rev),
      next_offset: null,
    }
  },
  'workspace.files.write': (p) => {
    visible(p.workspace_id)
    const file = state.files.get(p.path)
    if (!file) throw new Refusal('FILE_NOT_FOUND', 404)
    if (p.if_match !== String(file.rev)) throw new Refusal('FILE_CONFLICT', 409)
    file.content = p.content
    file.rev += 1
    return { schema_version: 1, path: p.path, rev: String(file.rev), size: file.content.length }
  },
  'workspace.changeset.list': (p) => {
    visible(p.workspace_id)
    return { schema_version: 1, drafts: [] }
  },
  'workspace.context.set': (p) => {
    state.contexts.push(p.context)
    return p.context
  },
  'workspace.channel.open': (p) => {
    const ws = visible(p.workspace_id)
    if (['terminal', 'lsp', 'dap', 'task'].includes(p.kind)) {
      if (ws.trust !== 'Trusted') throw new Refusal('WORKSPACE_TRUST_REQUIRED')
      if (ws.id === 'w-foreign') throw new Refusal('TERMINAL_ELEVATION_REQUIRED')
    }
    // The stub opens no channel.
    throw new Refusal('CAPABILITY_ABSENT', 501)
  },
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json', ...headers })
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const text = Buffer.concat(chunks).toString('utf8')
  return text ? JSON.parse(text) : {}
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  try {
    if (url.pathname === '/health') return send(res, 200, { ok: true })
    if (url.pathname === '/auth/session') {
      return send(res, 200, {
        authenticated: true,
        subject: 'ide-stub',
        tenant: 'local',
        webui_role: 'maintainer',
        roles: ['kg:read', 'kg:write'],
        csrf_token: CSRF,
      })
    }
    // Test controls, outside the served surface: another writer changes a file, and the tests read what the stub saw.
    if (url.pathname === '/__stub/touch') {
      const file = state.files.get(url.searchParams.get('path') ?? '')
      if (file) {
        file.content += '// changed elsewhere\n'
        file.rev += 1
      }
      return send(res, 200, { ok: true })
    }
    if (url.pathname === '/__stub/file') {
      const file = state.files.get(url.searchParams.get('path') ?? '')
      return send(res, file ? 200 : 404, { content: file?.content ?? null, rev: file?.rev ?? null })
    }
    if (url.pathname === '/__stub/contexts') return send(res, 200, state.contexts)
    const match = /^\/api\/v1\/ops\/([A-Za-z][A-Za-z0-9_.]*)$/.exec(url.pathname)
    if (!match || req.method !== 'POST') return send(res, 404, { detail: 'not found' })
    if (req.headers['x-csrf-token'] !== CSRF) throw new Refusal('UNAUTHENTICATED', 401)
    const op = match[1]
    const params = await readBody(req)
    if (op.startsWith('workspace.') && isAnonymous(req)) throw new Refusal('WORKSPACE_ANONYMOUS_REFUSED')
    if (params.workspace_id && state.otherTenant.has(params.workspace_id))
      throw new Refusal('WORKSPACE_NOT_FOUND', 404)
    const handler = operations[op]
    if (!handler) throw new Refusal('UNKNOWN_OP', 404)
    return send(res, 200, { ok: true, result: handler(params), meta: META })
  } catch (error) {
    if (error instanceof Refusal) {
      return send(res, error.status, {
        ok: false,
        error: { code: error.code, source: 'arbora', message: error.code, retryable: false, details: error.details },
        meta: META,
      })
    }
    return send(res, 500, { detail: 'stub failure' })
  }
}).listen(port, '127.0.0.1')
