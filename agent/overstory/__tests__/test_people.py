"""Arbora says who a person is and what they may do (OVERSTORY-IDENTITY-R014)."""

from __future__ import annotations

import asyncio
from typing import Any

import pytest
from fastapi.testclient import TestClient
from overstory.host import current_actor
from overstory.people import ANSWER_LIFE_S, People, Person, PersonRefused
from overstory.server import create_agent_web_app

pytestmark = pytest.mark.spec('OVERSTORY-IDENTITY-R014')

ORDINARY = Person(
    actor_id='usr:1',
    subject='subject-1',
    tenant_id='acme',
    roles=('person', 'tenant:acme', 'kg:read', 'work:write'),
)


class Arbora:
    """What the host answers, and how often it was asked."""

    def __init__(self, answer: Any) -> None:
        self.answer = answer
        self.asked = 0

    async def __call__(self, _token: str) -> Person:
        self.asked += 1
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer


def _client(mock_agent: Any, arbora: Any) -> tuple[TestClient, list[str]]:
    seen: list[str] = []

    async def operation() -> dict[str, Any]:
        seen.append(current_actor().actor_id)
        return {'value': {}}

    def compose(app: Any) -> None:
        for path in ('/api/v1/ops/preferences.set', '/api/future/write'):
            app.add_api_route(path, operation, methods=['POST'])

    app = create_agent_web_app(
        mock_agent,
        workspace_helpers={},
        listener_host='127.0.0.1',
        application_composer=compose,
        **({'person_of': arbora} if arbora else {}),
    )
    headers = {'Authorization': 'Bearer opaque-to-the-web-interface'}
    return TestClient(app, headers=headers), seen


def test_arbora_decides_on_its_own_operations(mock_agent):
    client, seen = _client(mock_agent, Arbora(ORDINARY))
    assert client.post('/api/v1/ops/preferences.set', json={}).status_code == 200
    assert seen == ['usr:1']


def test_pages_of_the_web_interface_keep_their_own_gate(mock_agent):
    client, seen = _client(mock_agent, Arbora(ORDINARY))
    refused = [
        client.post('/api/future/write', json={}),
        client.get('/api/enhanced/config'),
        client.get('/api/enhanced/files'),
        client.post('/api/enhanced/mcp/call', json={}),
    ]
    assert [answer.status_code for answer in refused] == [403] * 4
    assert seen == []


def test_a_change_from_another_site_is_refused(mock_agent):
    client, seen = _client(mock_agent, Arbora(ORDINARY))
    for path in ('/api/v1/ops/preferences.set', '/api/chats/messages'):
        answer = client.post(path, json={}, headers={'Origin': 'https://evil.example'})
        assert answer.status_code == 403
    assert seen == []


@pytest.mark.parametrize(
    ('answer', 'status', 'said'),
    [
        (PersonRefused(403, 'PERSON_REFUSED', 'Disabled.'), 403, 'Disabled.'),
        (ConnectionError('engine away'), 503, 'Try again in a minute'),
    ],
)
def test_no_answer_and_a_refusal_admit_nobody(mock_agent, answer, status, said):
    client, seen = _client(mock_agent, Arbora(answer))
    for refused in (
        client.post('/api/v1/ops/preferences.set', json={}),
        client.get('/api/enhanced/graph/stats'),
    ):
        assert refused.status_code == status
        assert said in refused.json()['detail']
        assert 'engine away' not in refused.text
    assert seen == []


def test_an_answer_counts_for_a_few_seconds_only():
    now = [100.0]
    arbora = Arbora(ORDINARY)
    people = People(arbora, clock=lambda: now[0])

    async def ask() -> str:
        return (await people.actor('token')).actor_id

    assert asyncio.run(ask()) == asyncio.run(ask()) == 'usr:1'
    assert arbora.asked == 1
    now[0] += ANSWER_LIFE_S
    arbora.answer = PersonRefused(403, 'PERSON_REFUSED', 'Disabled.')
    with pytest.raises(PersonRefused):
        asyncio.run(ask())
    assert arbora.asked == 2


def test_an_older_arbora_keeps_the_old_gate_and_is_named(
    mock_agent, authenticated_client_factory
):
    client, seen = _client(mock_agent, None)
    with authenticated_client_factory(client.app, scope='kg:read') as reader:
        answer = reader.post('/api/v1/ops/preferences.set', json={})
    assert answer.status_code == 403
    assert 'Update arbora' in answer.json()['message']
    assert seen == []


def test_a_silent_arbora_leaves_a_line_in_the_log_without_details(caplog):
    people = People(Arbora(RuntimeError('address and token of the engine')))
    with pytest.raises(PersonRefused) as refused:
        asyncio.run(people.person('token'))
    assert refused.value.status == 503
    assert 'arbora could not say who is signed in (RuntimeError)' in caplog.text
    assert 'address and token' not in caplog.text
