"""What the page says when a chat message got no answer (OVERSTORY-API-R011.6).

The sentence names what is wrong and a next step. The number finds the request in arbora's
records. An answer of the agent and a fault never look alike: a fault is raised, so the chat
shows it as an error and not as a message.
"""

from __future__ import annotations

from collections.abc import Mapping
from types import MappingProxyType
from typing import Any
from urllib.parse import urlsplit

import httpx

from .host import OperationUnavailable

__all__ = ['ChatTurnFailed', 'chat_fault', 'refused_answer', 'unanswered_run']

_SENTENCES = MappingProxyType(
    {
        'UNAUTHENTICATED': 'Your sign-in has ended. Sign in again and repeat the message.',
        'PERMISSION_DENIED': 'You may not start this agent. Ask the administrator.',
        'POLICY_DENIED': 'A rule of this installation refused the message.',
        'CONFIRMATION_REQUIRED': 'This message needs a confirmation before arbora runs it.',
        'RESOURCE_EXHAUSTED': 'A limit is reached. Try again later.',
        'UNAVAILABLE': 'A part that the agent needs is not available. Try again in a minute.',
        'INVALID_ARGUMENT': 'Arbora did not accept the message in this form.',
    }
)
_OTHER = 'Arbora could not answer the message.'
_LONGEST_REASON = 400
#: Why a run ended without an answer, by the reason in arbora's record of it.
_ENDED = MappingProxyType(
    {
        'CANCELLED_BY_PERSON': 'You stopped this run.',
        'CANCELLED': 'This run was stopped.',
        'RUN_INTERRUPTED': (
            'A restart of arbora interrupted this run. Look at the Work page to see what it '
            'already did before you send the message again.'
        ),
        'SESSIONS_ENDED': 'An administrator ended your sessions, and this run with them.',
        'PERSON_DISABLED': 'Your account is disabled, so this run ended.',
        'RIGHT_LOST': 'You lost a right that this run needs, so it ended.',
        'STANDING_UNAVAILABLE': 'Arbora could not check your rights. Try again in a minute.',
    }
)
_NO_ANSWER = 'The agent ended without an answer. The Work page shows what it did.'


class ChatTurnFailed(RuntimeError):
    """A chat message without an answer; its text is meant for the person."""


def _failed(sentence: str, number: str) -> ChatTurnFailed:
    return ChatTurnFailed(f'{sentence} Request {number}.')


def _address(url: str) -> str:
    """The address without a name or password that somebody wrote into it."""
    parts = urlsplit(url)
    return f'{parts.scheme}://{parts.netloc.rpartition("@")[2]}'


def _code(body: Any) -> str:
    error = body.get('error') if isinstance(body, Mapping) else None
    if isinstance(error, Mapping):
        error = error.get('code')
    return error if isinstance(error, str) else ''


def _sentence(body: Any) -> str:
    """Arbora's own reason for an agent that may not start, else the words for the code."""
    code = _code(body)
    if code == 'POLICY_DENIED':
        details = (
            body['error'].get('details') if isinstance(body['error'], Mapping) else None
        )
        reason = details.get('message') if isinstance(details, Mapping) else None
        if isinstance(reason, str) and 0 < len(reason) <= _LONGEST_REASON:
            return reason
    return _SENTENCES.get(code, _OTHER)


def refused_answer(body: Any, number: str) -> ChatTurnFailed | None:
    """The fault that an answer of arbora states, or ``None`` for a real answer."""
    if not isinstance(body, Mapping) or body.get('ok') is not False:
        return None
    return _failed(_sentence(body), number)


def _task(body: Any) -> Mapping[str, Any]:
    """The task in an answer of ``agents.run``, with or without the envelope around it."""
    inner = body.get('result') if isinstance(body, Mapping) and 'ok' in body else body
    task = inner.get('value') if isinstance(inner, Mapping) else None
    return task if isinstance(task, Mapping) else {}


def unanswered_run(body: Any, number: str) -> ChatTurnFailed:
    """The fault of a run that ended without a text.

    It must be a fault: an empty answer makes the chat's own agent loop send the message
    again, so a run that a person stopped would start once more.
    """
    metadata = _task(body).get('metadata')
    arbora = metadata.get('arbora') if isinstance(metadata, Mapping) else None
    code = arbora.get('errorCode') if isinstance(arbora, Mapping) else None
    return _failed(_ENDED.get(str(code), _NO_ANSWER), number)


def chat_fault(fault: Exception, url: str, number: str) -> ChatTurnFailed:
    """The sentence for a message that arbora refused or that never reached it."""
    if isinstance(fault, httpx.HTTPStatusError):
        try:
            body = fault.response.json()
        except ValueError:
            body = None
        return _failed(_sentence(body), number)
    if isinstance(fault, OperationUnavailable):
        return _failed(
            f'The service at {_address(url)} offers no agents. Check that ARBORA_API_URL '
            'names arbora.',
            number,
        )
    if isinstance(fault, httpx.ReadTimeout):
        return _failed(
            'Arbora did not answer in time. The agent may still be working; look at the '
            'Work page before you send the message again.',
            number,
        )
    return _failed(
        f'Arbora is not reachable at {_address(url)}. Check that arbora runs and that '
        'ARBORA_API_URL is right.',
        number,
    )
