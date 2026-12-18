// spec: OVERSTORY-IDE-R001.1
/**
 * The channel half of the IDE transport. A channel is admitted by
 * `workspace.channel.open`, which returns a one-use ticket valid 30 s. The
 * ticket travels only as the WebSocket subprotocol `arbora.channel.<id>`, never
 * in the URL, and the page holds no other credential: the host relays the
 * upgrade (`agent/overstory/workspace_channel.py`) and forwards each frame
 * unchanged.
 *
 * Wire shape of a frame (the ChannelFrame form of the contract): one WebSocket
 * text message is one frame, JSON `{"seq": n, "payload": ...}`, or
 * `{"heartbeat": true}` which is dropped here. A string payload reaches the
 * source as it is; any other payload reaches it as its JSON text. A resume
 * re-calls `workspace.channel.open` with the session and the last delivered
 * sequence, then connects with the new ticket.
 */
import type { ChannelHandle, ChannelKind, ChannelOpen, Frame, FrameData } from '@knuckles-team/arbora-ide/source'

/** The slice of the browser WebSocket the transport uses; tests inject a fake. */
export interface IdeSocket {
  binaryType: string
  send(data: FrameData): void
  close(code?: number, reason?: string): void
  addEventListener(type: 'open' | 'close' | 'error' | 'message', listener: (event: { data: unknown }) => void): void
}

export type SocketFactory = (url: string, protocols: string[]) => IdeSocket

export const CHANNEL_SUBPROTOCOL_PREFIX = 'arbora.channel.'

/** The same-origin relay path of one channel. The ticket is never part of it. */
export function channelPath(workspaceId: string, kind: ChannelKind, terminalId?: string): string {
  const path = `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/channel/${kind}`
  return terminalId ? `${path}?terminal_id=${encodeURIComponent(terminalId)}` : path
}

export function defaultSocketFactory(url: string, protocols: string[]): IdeSocket {
  const origin = new URL(url, window.location.href)
  origin.protocol = origin.protocol === 'https:' ? 'wss:' : 'ws:'
  return new WebSocket(origin, protocols) as unknown as IdeSocket
}

/** The rejection the package source maps to a worded state (`TransportError`). */
export class IdeTransportError extends Error {
  readonly code: 'UNAVAILABLE' | 'REFUSED'
  readonly detail: { code: string }
  constructor(code: 'UNAVAILABLE' | 'REFUSED', detail: { code: string }) {
    super(detail.code)
    this.name = 'IdeTransportError'
    this.code = code
    this.detail = detail
  }
}

/** A refusal at the upgrade: the ticket was used, expired or mismatched, which is one answer. */
export const upgradeRefused = (): IdeTransportError =>
  new IdeTransportError('REFUSED', { code: 'CHANNEL_STATE_ILLEGAL' })

export interface ChannelHandleOptions {
  workspaceId: string
  kind: ChannelKind
  /** An open parameter that rides on the upgrade URL, which the relay forwards unchanged. */
  terminalId?: string
  info: ChannelOpen
  socketFactory: SocketFactory
  /** Ask for a new ticket after a drop (`workspace.channel.open` with the session and the last sequence). */
  readmit(fromSeq: number): Promise<ChannelOpen>
}

/** Read one frame message. Heartbeats and anything that is not a frame yield null. */
export function decodeFrame(data: unknown): Frame | null {
  if (typeof data !== 'string') return null
  let value: unknown
  try {
    value = JSON.parse(data)
  } catch {
    return null
  }
  if (typeof value !== 'object' || value === null) return null
  const { seq, payload } = value as { seq?: unknown; payload?: unknown }
  if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 0 || payload === undefined) return null
  return { seq, data: typeof payload === 'string' ? payload : JSON.stringify(payload) }
}

/** Open the socket of one admitted channel and resolve when the upgrade completed. */
function connect(
  options: ChannelHandleOptions,
  info: ChannelOpen,
  hooks: { frame(frame: Frame): void; drop(): void },
): Promise<IdeSocket> {
  const socket = options.socketFactory(channelPath(options.workspaceId, options.kind, options.terminalId), [
    `${CHANNEL_SUBPROTOCOL_PREFIX}${info.channel_id}`,
  ])
  socket.binaryType = 'arraybuffer'
  return new Promise<IdeSocket>((resolve, reject) => {
    let opened = false
    socket.addEventListener('open', () => {
      opened = true
      resolve(socket)
    })
    socket.addEventListener('message', (event) => {
      const frame = decodeFrame(event.data)
      if (frame !== null) hooks.frame(frame)
    })
    const ended = () => {
      if (opened) hooks.drop()
      else reject(upgradeRefused())
    }
    socket.addEventListener('close', ended)
    socket.addEventListener('error', ended)
  })
}

/** Build the `ChannelHandle` the source wraps. It owns the socket and reconnects on request only. */
export async function createChannelHandle(options: ChannelHandleOptions): Promise<ChannelHandle> {
  const frameListeners = new Set<(frame: Frame) => void>()
  const dropListeners = new Set<() => void>()
  let socket: IdeSocket | null = null
  let closed = false
  const handle: ChannelHandle = {
    info: options.info,
    send(data) {
      socket?.send(data)
    },
    onFrame(listener) {
      frameListeners.add(listener)
      return () => frameListeners.delete(listener)
    },
    onDrop(listener) {
      dropListeners.add(listener)
      return () => dropListeners.delete(listener)
    },
    async reopen(fromSeq) {
      const previous = socket
      socket = null
      previous?.close()
      const info = await options.readmit(fromSeq)
      handle.info = info
      socket = await attach(info)
    },
    close() {
      closed = true
      socket?.close()
      socket = null
      frameListeners.clear()
      dropListeners.clear()
    },
  }
  const attach = (info: ChannelOpen) =>
    connect(options, info, {
      frame: (frame) => {
        for (const listener of [...frameListeners]) listener(frame)
      },
      drop: () => {
        if (closed) return
        for (const listener of [...dropListeners]) listener()
      },
    })
  socket = await attach(options.info)
  return handle
}
