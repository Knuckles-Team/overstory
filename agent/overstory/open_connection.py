"""A stream or socket that ends when its person signs out.

A request is checked once, when it arrives. A chat stream or a socket stays open for longer,
so it asks again while it is in use whether the session behind it goes on. After the end the
browser gets nothing more. The work behind the connection is not stopped: a sign-out ends
what a browser may see, not an agent that the person started.
"""

from __future__ import annotations

import logging
import time
from collections.abc import Awaitable, Callable
from typing import Any

from .page_sessions import LIVE_ANSWER_S
from .people import PersonRefused

__all__ = ['SIGNED_OUT_CLOSE', 'OpenConnection']

logger = logging.getLogger(__name__)

#: The close code that a socket gets when its person is no longer signed in.
SIGNED_OUT_CLOSE = 4401


class OpenConnection:
    """``send`` and ``receive`` of one connection, as long as its session goes on."""

    def __init__(
        self,
        kind: str,
        receive: Any,
        send: Any,
        goes_on: Callable[[], Awaitable[bool]],
        *,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._kind, self._goes_on, self._clock = kind, goes_on, clock
        self._receive, self._send = receive, send
        self._asked = clock()
        self._started = self._ended = False

    async def send(self, message: Any) -> None:
        """Pass ``message`` on; after the end of the session nothing is passed on."""
        if self._ended:
            return
        if self._started and not await self._still():
            await self._close()
            return
        self._started = True
        await self._send(message)

    async def receive(self) -> Any:
        """The next message; a socket whose session ended reads that it was closed."""
        message = await self._receive()
        if self._kind != 'websocket' or message.get('type') != 'websocket.receive':
            return message
        if not self._ended and not await self._still():
            await self._close()
        if self._ended:
            return {'type': 'websocket.disconnect', 'code': SIGNED_OUT_CLOSE}
        return message

    async def _still(self) -> bool:
        now = self._clock()
        if now - self._asked < LIVE_ANSWER_S:
            return True
        self._asked = now
        try:
            return await self._goes_on()
        except PersonRefused as refused:
            logger.warning('an open connection is closed (%s)', refused.code)
            return False

    async def _close(self) -> None:
        self._ended = True
        if self._kind == 'websocket':
            await self._send({'type': 'websocket.close', 'code': SIGNED_OUT_CLOSE})
        else:
            await self._send(
                {'type': 'http.response.body', 'body': b'', 'more_body': False}
            )
