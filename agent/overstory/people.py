"""Who the signed-in person is and what they may do, as arbora says it.

The host answers this question for one bearer token (``PersonOf``). The web interface then
never reads rights from a provider's token: a provider need not know arbora's rights at all.
An answer is kept for a few seconds, because one page asks for many things at once. No
answer refuses the request.
"""

from __future__ import annotations

import hashlib
import logging
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass

from .host import ActorContext

__all__ = [
    'ANSWER_LIFE_S',
    'People',
    'Person',
    'PersonOf',
    'PersonRefused',
    'actor_of',
]

logger = logging.getLogger(__name__)

#: How long one answer counts, in seconds.
ANSWER_LIFE_S = 15.0
_MAX_HELD = 4096


@dataclass(frozen=True, slots=True)
class Person:
    """Arbora's answer for one verified token."""

    actor_id: str
    #: What the provider calls the person.
    subject: str
    tenant_id: str
    label: str = ''
    #: Role names and the rights that count now.
    roles: tuple[str, ...] = ()
    groups: tuple[str, ...] = ()
    expires_at: int | None = None
    human: bool = True


class PersonRefused(PermissionError):
    """Arbora does not let this caller in, or did not answer."""

    def __init__(self, status: int, code: str, sentence: str) -> None:
        super().__init__(sentence)
        self.status = status
        self.code = code
        self.sentence = sentence


#: Answers for one bearer token, or raises :class:`PersonRefused`.
PersonOf = Callable[[str], Awaitable[Person]]


class People:
    """The host's answers, each kept for :data:`ANSWER_LIFE_S`."""

    def __init__(
        self, person_of: PersonOf, *, clock: Callable[[], float] = time.monotonic
    ) -> None:
        self._person_of, self._clock = person_of, clock
        self._held: dict[str, tuple[Person, float]] = {}

    async def person(self, token: str) -> Person:
        """The person behind ``token`` now.

        Raises:
            PersonRefused: they may not come in, or arbora did not answer.
        """
        key, now = _digest(token), self._clock()
        held = self._held.get(key)
        if held is not None and now < held[1]:
            return held[0]
        self._held.pop(key, None)
        try:
            person = await self._person_of(token)
        except PersonRefused:
            raise
        except Exception as fault:
            logger.warning(
                'arbora could not say who is signed in (%s)', type(fault).__name__
            )
            raise PersonRefused(
                503,
                'IDENTITY_UNAVAILABLE',
                'Sign-in can not be checked at the moment. Try again in a minute.',
            ) from fault
        if len(self._held) >= _MAX_HELD:
            self._held = {k: v for k, v in self._held.items() if now < v[1]}
        if len(self._held) < _MAX_HELD:
            self._held[key] = (person, now + ANSWER_LIFE_S)
        return person

    def forget(self, token: str) -> None:
        """Ask again at the next request with ``token``."""
        self._held.pop(_digest(token), None)

    async def actor(self, token: str) -> ActorContext:
        """:meth:`person` as the verified actor of a request."""
        return actor_of(await self.person(token), token)


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode('utf-8', 'surrogatepass')).hexdigest()


def actor_of(person: Person, credential: str | None = None) -> ActorContext:
    """``person`` as the verified actor of a request."""
    return ActorContext(
        actor_id=person.actor_id,
        subject=person.subject,
        tenant_id=person.tenant_id,
        actor_type='human' if person.human else 'automated_service',
        roles=person.roles,
        groups=person.groups,
        authenticated=True,
        credential_expires_at=person.expires_at,
        credential=credential,
    )
