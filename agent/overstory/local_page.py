"""The page of a local install without a sign-in.

Nobody signs in there, and still not every program on the computer may ask: the page
carries a secret that its host gave to the person who started it. The host decides both
who asks (``person``) and what a one-time code is worth (``exchange``). This module only
tells the page where it stands.
"""

from __future__ import annotations

import json
from typing import Any, Protocol

from .people import Person, PersonRefused
from .rbac import resolve_webui_role

__all__ = ['EXCHANGE_PATH', 'LocalEntry', 'LocalPageMiddleware']

EXCHANGE_PATH = '/local/session'
_SESSION_PATH = '/auth/session'


class LocalEntry(Protocol):
    """What the host answers for the one local person."""

    async def person(self, scope: Any) -> Person:
        """The local person, for a request that proves itself.

        Raises:
            PersonRefused: it does not; the sentence says what to do.
        """
        ...

    async def exchange(self, scope: Any, receive: Any, send: Any) -> bool:
        """Answer the exchange of a code; ``False`` when the request is something else."""
        ...


class LocalPageMiddleware:
    """Answers the exchange of a code and the page's question who is there."""

    def __init__(self, app: Any, *, entry: LocalEntry) -> None:
        self.app, self.entry = app, entry

    async def __call__(self, scope: Any, receive: Any, send: Any) -> None:
        if scope.get('type') == 'http':
            asked = (scope.get('method'), scope.get('path'))
            if asked == ('GET', _SESSION_PATH):
                await self._session(scope, send)
                return
            if asked == ('POST', EXCHANGE_PATH) and await self.entry.exchange(
                scope, receive, send
            ):
                return
        await self.app(scope, receive, send)

    async def _session(self, scope: Any, send: Any) -> None:
        body: dict[str, Any] = {'authenticated': False, 'mode': 'none', 'roles': []}
        try:
            person = await self.entry.person(scope)
        except PersonRefused as refused:
            body['refusal'] = {'code': refused.code, 'message': refused.sentence}
        else:
            body |= {
                'authenticated': True,
                'subject': person.subject,
                'tenant': person.tenant_id,
                'webui_role': resolve_webui_role(person.roles, authenticated=True),
            }
        headers = [
            (b'content-type', b'application/json'),
            (b'cache-control', b'no-store'),
        ]
        await send({'type': 'http.response.start', 'status': 200, 'headers': headers})
        await send({'type': 'http.response.body', 'body': json.dumps(body).encode()})
