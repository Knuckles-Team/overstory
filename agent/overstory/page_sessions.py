"""The host's own session behind each browser that is signed in.

The browser holds its session in a sealed cookie, so clearing the cookie alone would leave
every copy of it valid. The host therefore keeps a session for each sign-in and ends it at
the sign-out. The cookie names that session; without a live one it opens nothing.
"""

from __future__ import annotations

import hashlib
import logging
import time
from collections.abc import Callable
from typing import Any, Protocol

from .people import PersonRefused

__all__ = ['LIVE_ANSWER_S', 'HostSessions', 'PageSessions']

logger = logging.getLogger(__name__)

#: How long another instance may still serve a session that ended here, in seconds.
LIVE_ANSWER_S = 5.0
_MAX_HELD = 4096
#: Where the sealed cookie names the host's session and whose it is.
_SECRET, _PERSON = 'host_session', 'host_person'


class HostSessions(Protocol):
    """The host's sessions; each method raises :class:`PersonRefused` to refuse."""

    async def open(self, token: str) -> tuple[str, str]:
        """Open a session for a token issued a moment ago: whose it is, and its secret."""
        ...

    async def holder(self, secret: str) -> str | None:
        """Whose live session this is; ``None`` when it ended."""
        ...

    async def end(self, secret: str, token: str) -> None:
        """End the session, and the work that was started with ``token``'s sign-in."""
        ...


def _unavailable() -> PersonRefused:
    return PersonRefused(
        503,
        'IDENTITY_UNAVAILABLE',
        'Your session can not be checked at the moment. Try again in a minute.',
    )


class PageSessions:
    """Which cookies still belong to a live session of the host."""

    def __init__(
        self, host: HostSessions, *, clock: Callable[[], float] = time.monotonic
    ) -> None:
        self._host, self._clock = host, clock
        self._live: dict[str, tuple[str, float]] = {}

    async def named(self, session: dict[str, Any]) -> dict[str, Any]:
        """``session`` with a new session of the host, for a sign-in just completed."""
        try:
            person, secret = await self._host.open(str(session['access_token']))
        except PersonRefused as refused:
            # The cookie then opens nothing; the page asks again and shows the reason.
            logger.warning('no session was opened (%s)', refused.code)
            return session
        return {**session, _SECRET: secret, _PERSON: person}

    @staticmethod
    def kept(old: dict[str, Any], new: dict[str, Any]) -> dict[str, Any]:
        """``new`` tokens in the same session of the host."""
        return {**new, **{k: old[k] for k in (_SECRET, _PERSON) if k in old}}

    async def live(self, session: dict[str, Any]) -> bool:
        """Whether the session that ``session`` names goes on.

        Raises:
            PersonRefused: the host can not say.
        """
        secret, person = session.get(_SECRET), session.get(_PERSON)
        if not (isinstance(secret, str) and secret and isinstance(person, str)):
            return False
        key, now = _digest(secret), self._clock()
        held = self._live.get(key)
        if held is not None and now < held[1]:
            return held[0] == person
        self._live.pop(key, None)
        holder = await self._holder(secret)
        if holder is not None:
            self._hold(key, holder, now)
        return holder == person

    async def end(self, session: dict[str, Any]) -> None:
        """End the session for every copy of its cookie.

        Raises:
            PersonRefused: the host could not end it, so the person is still signed in.
        """
        secret = session.get(_SECRET)
        if not (isinstance(secret, str) and secret):
            return
        try:
            await self._host.end(secret, str(session.get('access_token') or ''))
        except PersonRefused:
            raise
        except Exception as fault:
            logger.warning('a session could not be ended (%s)', type(fault).__name__)
            raise _unavailable() from fault
        finally:
            self._live.pop(_digest(secret), None)

    async def _holder(self, secret: str) -> str | None:
        try:
            return await self._host.holder(secret)
        except PersonRefused:
            raise
        except Exception as fault:
            logger.warning('a session could not be read (%s)', type(fault).__name__)
            raise _unavailable() from fault

    def _hold(self, key: str, holder: str, now: float) -> None:
        if len(self._live) >= _MAX_HELD:
            self._live = {k: v for k, v in self._live.items() if now < v[1]}
        if len(self._live) < _MAX_HELD:
            self._live[key] = (holder, now + LIVE_ANSWER_S)


def _digest(secret: str) -> str:
    return hashlib.sha256(secret.encode('utf-8', 'surrogatepass')).hexdigest()
