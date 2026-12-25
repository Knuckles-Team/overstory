"""Without a sign-in the host asks arbora as the person, and shows a refusal as one.

OVERSTORY-IDENTITY-R015.
"""

from __future__ import annotations

from typing import Any

import httpx
import pytest
from fastapi import HTTPException
from overstory import host
from overstory.host import ActorContext, HttpOperationTransport, served, use_actor

PAGE = {'x-arbora-page-session': 'page-value'}
PERSON = ActorContext(actor_id='anonymous', local_proof=PAGE)


async def _ask(base_url: str, actor: ActorContext, answer: httpx.Response) -> Any:
    seen: list[httpx.Request] = []

    def handle(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return answer

    async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
        transport = HttpOperationTransport(base_url, actor=actor, client=client)
        await transport.invoke('fleet.servers', {})
    return seen[0].headers


@pytest.mark.parametrize(
    'base_url',
    ['http://127.0.0.1:8000/api/v1', 'http://localhost:8000', 'http://[::1]:8000'],
)
async def test_the_proof_of_the_page_reaches_arbora_on_this_computer(base_url):
    headers = await _ask(base_url, PERSON, httpx.Response(200, json={'ok': True}))
    assert headers['x-arbora-page-session'] == 'page-value'


async def test_the_proof_stays_on_this_computer():
    answer = httpx.Response(200, json={'ok': True})
    headers = await _ask('https://arbora.example/api/v1', PERSON, answer)
    assert 'x-arbora-page-session' not in headers


@pytest.mark.parametrize(
    ('status', 'body', 'expected'),
    [
        (
            401,
            {'error': 'The local secret is required', 'code': 'LOCAL_SECRET_REQUIRED'},
            (401, 'LOCAL_SECRET_REQUIRED'),
        ),
        (
            200,
            {'error': 'The local secret is required', 'code': 'LOCAL_SECRET_REQUIRED'},
            (401, 'LOCAL_SECRET_REQUIRED'),
        ),
        (403, {'error': 'Anonymous local request refused'}, (502, 'INTERNAL')),
    ],
)
async def test_a_refusal_in_front_of_the_operation_is_an_error(status, body, expected):
    def handle(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(status, json=body)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
        transport = HttpOperationTransport(
            'http://127.0.0.1:8000', actor=PERSON, client=client
        )
        with use_actor(PERSON), pytest.raises(HTTPException) as refused:
            await served('fleet.servers', transport=transport)
    assert (refused.value.status_code, refused.value.detail) == expected
    assert host.bound_actor() is None
