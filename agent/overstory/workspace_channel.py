"""Relay for the workspace IDE channel (OVERSTORY-IDE-R001.1).

The browser opens one same-origin WebSocket at
``/api/v1/workspaces/{id}/channel/{kind}``. Admission already happened: the page
called the served operation ``workspace.channel.open``, which returned a one-use
ticket bound to the principal, the workspace and the kind. The browser presents
that ticket as the WebSocket subprotocol ``arbora.channel.<id>``, never in the
URL. This host relays the upgrade to arbora and forwards each frame unchanged in
both directions. The query string (the open parameters, such as a terminal id) is forwarded to arbora unchanged.

The relay adds no credential and holds no admission rule: the ticket is the only
admission, and arbora refuses a used, expired or mismatched one. The relay logs
the kind, the workspace identifier and the frame count, never a payload or a
ticket.
"""

from __future__ import annotations

import asyncio
import logging
import re
from collections.abc import Callable
from urllib.parse import quote

from fastapi import APIRouter, WebSocket
from starlette.websockets import WebSocketState
from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed, InvalidHandshake

from .host import config

logger = logging.getLogger('overstory.workspace_channel')

#: The channel kinds the relay accepts. Any other kind is refused before upstream is contacted.
CHANNEL_KINDS = frozenset(
    {'watch', 'terminal', 'lsp', 'dap', 'task', 'collab', 'presence'}
)
SUBPROTOCOL_PREFIX = 'arbora.channel.'

_WORKSPACE_ID = r'[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}'
_PATH = re.compile(
    rf'^/api/v1/workspaces/{_WORKSPACE_ID}/channel/(?:{"|".join(sorted(CHANNEL_KINDS))})$'
)
_WORKSPACE_ID_RE = re.compile(f'^{_WORKSPACE_ID}$')
#: The open parameters (a terminal id, for example) travel as the query string. One bounded, URL-safe string.
_QUERY = re.compile(r'^[A-Za-z0-9_.:=&~-]{0,512}$')
_TICKET_SUBPROTOCOL = re.compile(r'^arbora\.channel\.[A-Za-z0-9_-]{8,128}$')
#: Arbora bounds one frame at 1 MiB by default and 8 MiB at most.
_MAX_FRAME_BYTES = 8 * 1024 * 1024 + 1024
_CONNECT_TIMEOUT_S = 10.0
#: Closing upstream never waits long on a peer that does not answer the close.
_CLOSE_TIMEOUT_S = 2.0
#: Close codes the browser may receive. Anything else becomes a normal close.
_APPLICATION_CLOSE_CODES = range(4000, 5000)
_REFUSED = 4403


def is_workspace_channel_path(path: str) -> bool:
    """Whether ``path`` is exactly one relay path (used by the host scope floor)."""

    return _PATH.fullmatch(path) is not None


def _upstream_url(base: str, workspace_id: str, kind: str, query: str = '') -> str:
    root = base.rstrip('/')
    if root.startswith('https://'):
        root = 'wss://' + root.removeprefix('https://')
    elif root.startswith('http://'):
        root = 'ws://' + root.removeprefix('http://')
    url = f'{root}/workspaces/{quote(workspace_id, safe="")}/channel/{kind}'
    return f'{url}?{query}' if query else url


def _ticket(websocket: WebSocket) -> str | None:
    """The one ticket subprotocol the browser offered, or ``None`` when absent or ambiguous."""

    offered = [
        p
        for p in websocket.scope.get('subprotocols') or []
        if p.startswith(SUBPROTOCOL_PREFIX)
    ]
    if len(offered) != 1 or not _TICKET_SUBPROTOCOL.fullmatch(offered[0]):
        return None
    return offered[0]


async def _to_upstream(
    websocket: WebSocket, upstream: object, count: list[int]
) -> None:
    send = upstream.send  # type: ignore[attr-defined]
    while True:
        message = await websocket.receive()
        if message['type'] == 'websocket.disconnect':
            return
        data = message.get('bytes')
        if data is None:
            data = message.get('text')
        if data is None:
            continue
        await send(data)
        count[0] += 1


async def _to_client(websocket: WebSocket, upstream: object, count: list[int]) -> None:
    async for frame in upstream:  # type: ignore[attr-defined]
        if isinstance(frame, str):
            await websocket.send_text(frame)
        else:
            await websocket.send_bytes(bytes(frame))
        count[0] += 1


def _client_close_code(upstream_code: int | None) -> int:
    if upstream_code is not None and upstream_code in _APPLICATION_CLOSE_CODES:
        return upstream_code
    return 1000


def build_workspace_channel_router(
    upstream_base: Callable[[], str] | None = None,
) -> APIRouter:
    """Build the relay router. ``upstream_base`` defaults to the configured Arbora API URL."""

    router = APIRouter()
    base_of = upstream_base or (lambda: str(config.arbora_api_url))

    @router.websocket('/api/v1/workspaces/{workspace_id}/channel/{kind}')
    async def relay(websocket: WebSocket, workspace_id: str, kind: str) -> None:
        ticket = _ticket(websocket)
        if (
            kind not in CHANNEL_KINDS
            or not _WORKSPACE_ID_RE.fullmatch(workspace_id)
            or ticket is None
            or not _QUERY.fullmatch(websocket.url.query)
        ):
            await websocket.close(code=_REFUSED)
            return
        try:
            async with connect(
                _upstream_url(base_of(), workspace_id, kind, websocket.url.query),
                subprotocols=[ticket],  # type: ignore[list-item]
                open_timeout=_CONNECT_TIMEOUT_S,
                close_timeout=_CLOSE_TIMEOUT_S,
                max_size=_MAX_FRAME_BYTES,
                compression=None,
                proxy=None,
            ) as upstream:
                if upstream.subprotocol != ticket:
                    await websocket.close(code=_REFUSED)
                    return
                await websocket.accept(subprotocol=ticket)
                frames = [0]
                logger.info(
                    'workspace channel open kind=%s workspace=%s', kind, workspace_id
                )
                tasks = [
                    asyncio.ensure_future(_to_upstream(websocket, upstream, frames)),
                    asyncio.ensure_future(_to_client(websocket, upstream, frames)),
                ]
                try:
                    await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
                finally:
                    for task in tasks:
                        task.cancel()
                    logger.info(
                        'workspace channel closed kind=%s workspace=%s frames=%d',
                        kind,
                        workspace_id,
                        frames[0],
                    )
                    await asyncio.gather(*tasks, return_exceptions=True)
                if websocket.application_state is WebSocketState.CONNECTED:
                    await websocket.close(code=_client_close_code(upstream.close_code))
        except (InvalidHandshake, OSError, TimeoutError):
            # Arbora refused the upgrade (a used, expired or mismatched ticket), or did not answer.
            if websocket.application_state is WebSocketState.CONNECTING:
                await websocket.close(code=_REFUSED)
        except ConnectionClosed:
            if websocket.application_state is WebSocketState.CONNECTED:
                await websocket.close(code=1000)

    return router
