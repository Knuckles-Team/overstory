// spec: OVERSTORY-IDE-R001.1
/**
 * The one transport the IDE package talks through. Every workspace operation
 * goes through `callServed`, so the browser session adds credentials host side
 * and this module never holds a token, a cookie value or a secret path.
 */
import { z } from 'zod'
import {
  CHANNEL_KINDS,
  ChannelOpenSchema,
  type ArboraTransport,
  type ChannelHandle,
  type ChannelKind,
  type ChannelOpen,
  type PlanPreview,
  isPlanOperation,
} from '@knuckles-team/arbora-ide/source'
import operations from '@knuckles-team/arbora-ide/source/operations.json'
import { callServed, type ServedReply } from '@/lib/arbora-api/served'
import { createChannelHandle, defaultSocketFactory, IdeTransportError, type SocketFactory } from './channel'

/** What the page learns about a refusal that the editor also shows in its own words. */
export interface IdeRefusal {
  op: string
  kind: 'unavailable' | 'denied' | 'pending' | 'error'
  code: string
  planRef: string | null
  consoleUrl: string | null
}

export interface IdeTransportOptions {
  /** Called for every non-ready reply, so the page can show the trust prompt or the elevation notice. */
  onRefusal?: (refusal: IdeRefusal) => void
  socketFactory?: SocketFactory
}

const ALLOWED_OPERATIONS: ReadonlySet<string> = new Set(operations.operations.map((entry) => entry.name))

/** The error the package source maps to a worded refusal (`TransportError`). */
function reject(code: 'UNAVAILABLE' | 'REFUSED', detail: { code: string }) {
  return new IdeTransportError(code, detail)
}

/** The plan preview of a plan-confirmed operation's first call, when arbora sent all three parts. */
function previewOf(op: string, params: Record<string, unknown>, reply: ServedReply<unknown>): PlanPreview | null {
  if (reply.kind !== 'pending' || reply.code !== 'CONFIRMATION_REQUIRED') return null
  if (!isPlanOperation(op) || params.execute === true) return null
  if (reply.planRef === null || reply.summary === null || reply.expiresAt === null) return null
  return { plan_ref: reply.planRef, summary: reply.summary, expires_at: reply.expiresAt }
}

function toResult(op: string, reply: ServedReply<unknown>, options: IdeTransportOptions): unknown {
  if (reply.kind === 'ready') return reply.result
  const refusal: IdeRefusal = {
    op,
    kind: reply.kind,
    code: reply.code,
    planRef: reply.kind === 'pending' ? reply.planRef : null,
    consoleUrl: reply.kind === 'pending' ? reply.consoleUrl : null,
  }
  options.onRefusal?.(refusal)
  if (reply.kind === 'unavailable') throw reject('UNAVAILABLE', { code: reply.code })
  throw reject('REFUSED', { code: reply.code })
}

export function createIdeTransport(options: IdeTransportOptions = {}): ArboraTransport {
  const socketFactory = options.socketFactory ?? defaultSocketFactory

  async function invoke(op: string, params: Record<string, unknown>): Promise<unknown> {
    if (!ALLOWED_OPERATIONS.has(op)) throw reject('REFUSED', { code: 'OP_NOT_ALLOWED' })
    const reply = await callServed(op, params, z.unknown())
    // The editor's own confirm flow answers a preview, so it is a result and not a refusal.
    return previewOf(op, params, reply) ?? toResult(op, reply, options)
  }

  async function admit(kind: ChannelKind, params: Record<string, unknown>): Promise<ChannelOpen> {
    const raw = await invoke('workspace.channel.open', { ...params, kind })
    const parsed = ChannelOpenSchema.safeParse(raw)
    if (!parsed.success) throw reject('REFUSED', { code: 'RECORD_INVALID' })
    return parsed.data
  }

  return {
    invoke,
    async openChannel(kind, params): Promise<ChannelHandle> {
      if (!(CHANNEL_KINDS as readonly string[]).includes(kind))
        throw reject('REFUSED', { code: 'CHANNEL_KIND_UNKNOWN' })
      const workspaceId = params.workspace_id
      if (typeof workspaceId !== 'string') throw reject('REFUSED', { code: 'WORKSPACE_NOT_FOUND' })
      const info = await admit(kind, params)
      return createChannelHandle({
        workspaceId,
        kind,
        ...(typeof params.terminal_id === 'string' ? { terminalId: params.terminal_id } : {}),
        info,
        socketFactory,
        readmit: (fromSeq) => admit(kind, { ...params, session_id: info.session_id, last_seq: fromSeq - 1 }),
      })
    },
  }
}
