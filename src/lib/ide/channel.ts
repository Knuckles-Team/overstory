// spec: OVERSTORY-IDE-R001.1
/**
 * The channel half of the IDE transport. A channel is admitted by
 * `workspace.channel.open`, which returns a one-use ticket valid 30 s. The
 * ticket travels only as the WebSocket subprotocol `arbora.channel.<id>`, never
 * in the URL, and the page holds no other credential: the host relays the
 * upgrade (`agent/overstory/workspace_channel.py`) and forwards each frame
 * unchanged.
 *
 * Wire shape of a frame: one WebSocket message is one frame. A text message is
 * a string frame and a binary message is a byte frame. A frame carries no
 * envelope. Its sequence number is `ChannelOpen.last_seq` plus its position on
 * the socket, so a resume that reports the last delivered sequence replays from
 * the next one.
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
export function channelPath(workspaceId: string, kind: ChannelKind): string {
  return `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/channel/${kind}`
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
  info: ChannelOpen
  socketFactory: SocketFactory
  /** Ask for a new ticket after a drop (`workspace.channel.open` with the session and the last sequence). */
  readmit(fromSeq: number): Promise<ChannelOpen>
}

function decode(data: unknown): FrameData | null {
  if (typeof data === 'string') return data
  if (data instanceof ArrayBuffer) return new Uint8Array(data)
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  return null
}

/** Open the socket of one admitted channel and resolve when the upgrade completed. */
function connect(
  options: ChannelHandleOptions,
  info: ChannelOpen,
  baseSeq: number,
  hooks: { frame(frame: Frame): void; drop(): void },
): Promise<IdeSocket> {
  const socket = options.socketFactory(channelPath(options.workspaceId, options.kind), [
    `${CHANNEL_SUBPROTOCOL_PREFIX}${info.channel_id}`,
  ])
  socket.binaryType = 'arraybuffer'
  return new Promise<IdeSocket>((resolve, reject) => {
    let opened = false
    let seq = baseSeq
    socket.addEventListener('open', () => {
      opened = true
      resolve(socket)
    })
    socket.addEventListener('message', (event) => {
      const data = decode(event.data)
      if (data === null) return
      seq += 1
      hooks.frame({ seq, data })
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
      socket = await attach(info, fromSeq - 1)
    },
    close() {
      closed = true
      socket?.close()
      socket = null
      frameListeners.clear()
      dropListeners.clear()
    },
  }
  const attach = (info: ChannelOpen, baseSeq: number) =>
    connect(options, info, baseSeq, {
      frame: (frame) => {
        for (const listener of [...frameListeners]) listener(frame)
      },
      drop: () => {
        if (closed) return
        for (const listener of [...dropListeners]) listener()
      },
    })
  socket = await attach(options.info, options.info.last_seq)
  return handle
}
