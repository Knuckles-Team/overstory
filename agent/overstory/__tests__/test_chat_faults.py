"""A chat message without an answer says why, as an error (OVERSTORY-API-R011.6)."""

from __future__ import annotations

import json
from typing import Any

import httpx
import pytest
from overstory.chat_faults import ChatTurnFailed
from overstory.host import OperationUnavailable
from overstory.orchestrator_model import build_orchestrator_model
from pydantic_ai import Agent
from pydantic_ai.ui.vercel_ai import VercelAIAdapter
from starlette.requests import Request

pytestmark = pytest.mark.spec('OVERSTORY-API-R011.6')

ADDRESS = 'https://name:secret@arbora.example:8443/api/v1'
SENT = httpx.Request('POST', ADDRESS)


def _refused(code: str, status: int = 428) -> httpx.HTTPStatusError:
    body = {'ok': False, 'error': {'code': code, 'message': 'inner detail'}}
    return httpx.HTTPStatusError(
        'inner text', request=SENT, response=httpx.Response(status, json=body)
    )


@pytest.fixture(autouse=True)
def _arbora_address(monkeypatch: pytest.MonkeyPatch) -> None:
    from overstory.host import config

    monkeypatch.setattr(config, 'arbora_api_url', ADDRESS)


def _agent(outcome: Any) -> tuple[Agent, list[str]]:
    numbers: list[str] = []

    async def invoke(_op: str, _params: Any, *, idempotency_key: str) -> Any:
        numbers.append(idempotency_key)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    return Agent(build_orchestrator_model(invoke=invoke)), numbers


def _ended(state: str, code: str | None) -> dict[str, Any]:
    task = {
        'id': 'task-1',
        'contextId': 'context-1',
        'status': {'state': state},
        'metadata': {'arbora': {'errorCode': code}},
    }
    return {'ok': True, 'result': {'value': task}}


@pytest.mark.parametrize(
    ('state', 'code', 'said'),
    [
        ('failed', 'CANCELLED_BY_PERSON', 'You stopped this run.'),
        (
            'failed',
            'RUN_INTERRUPTED',
            'Work page to see what it already did before you',
        ),
        ('failed', 'SESSIONS_ENDED', 'An administrator ended your sessions'),
        ('failed', 'SOMETHING_NEW', 'ended without an answer'),
        ('completed', None, 'ended without an answer'),
    ],
)
async def test_a_run_without_an_answer_is_a_fault_and_never_starts_again(
    state: str, code: str | None, said: str
) -> None:
    agent, numbers = _agent(_ended(state, code))
    with pytest.raises(ChatTurnFailed, match=said):
        await agent.run('Hello.')
    assert len(numbers) == 1
    with pytest.raises(ChatTurnFailed, match=said):
        async with agent.run_stream('Hello.'):
            pass
    assert len(numbers) == 2


@pytest.mark.parametrize(
    ('outcome', 'said'),
    [
        (
            httpx.ConnectError('[Errno 111] refused', request=SENT),
            'Arbora is not reachable at https://arbora.example:8443.',
        ),
        (OperationUnavailable('agents.run', 'agents.run'), 'offers no agents'),
        (httpx.ReadTimeout('', request=SENT), 'look at the Work page'),
        (_refused('CONFIRMATION_REQUIRED'), 'needs a confirmation'),
        (_refused('SOMETHING_NEW', 500), 'could not answer the message'),
        (
            {'ok': False, 'error': {'code': 'UNAVAILABLE', 'message': 'inner detail'}},
            'Try again in a minute',
        ),
    ],
)
async def test_each_fault_has_a_sentence_and_the_request_number(
    outcome: Any, said: str
) -> None:
    agent, numbers = _agent(outcome)
    with pytest.raises(ChatTurnFailed) as failed:
        await agent.run('hello')
    text = str(failed.value)
    assert said in text
    assert text.endswith(f'Request {numbers[0]}.')
    for hidden in ('secret', 'inner', 'Errno'):
        assert hidden not in text


async def test_the_page_gets_an_error_and_no_answer() -> None:
    agent, _ = _agent(httpx.ConnectError('refused', request=SENT))
    message = {'id': 'm', 'role': 'user', 'parts': [{'type': 'text', 'text': 'hello'}]}
    payload = json.dumps(
        {'id': 'c', 'trigger': 'submit-message', 'messages': [message]}
    ).encode()

    async def receive() -> dict[str, Any]:
        return {'type': 'http.request', 'body': payload, 'more_body': False}

    scope = {
        'type': 'http',
        'method': 'POST',
        'path': '/api/chats/messages',
        'headers': [(b'content-type', b'application/json')],
    }
    response = await VercelAIAdapter.dispatch_request(
        Request(scope, receive), agent=agent, sdk_version=7
    )
    chunks = [chunk async for chunk in response.body_iterator]
    lines = ''.join(c.decode() if isinstance(c, bytes) else c for c in chunks)
    events = [
        json.loads(line[6:])
        for line in lines.splitlines()
        if line.startswith('data: {')
    ]
    errors = [each['errorText'] for each in events if each['type'] == 'error']
    assert len(errors) == 1 and 'not reachable at https://arbora' in errors[0]
    assert not any(each['type'] == 'text-delta' for each in events)


async def test_the_reason_that_arbora_gives_for_a_refused_start_is_shown() -> None:
    reason = 'This agent was removed, so it can not run.'
    body = {
        'ok': False,
        'error': {
            'code': 'POLICY_DENIED',
            'message': 'Request refused',
            'details': {'reason': 'agent_removed', 'message': reason},
        },
    }
    refused = httpx.HTTPStatusError(
        'inner text', request=SENT, response=httpx.Response(403, json=body)
    )
    agent, numbers = _agent(refused)
    with pytest.raises(ChatTurnFailed) as told:
        await agent.run('hello')
    assert str(told.value) == f'{reason} Request {numbers[0]}.'
