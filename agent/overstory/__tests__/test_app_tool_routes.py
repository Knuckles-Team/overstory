"""The two doors of in-page connector apps follow arbora's rule (OVERSTORY-IDENTITY-R014)."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient
from overstory import api_extensions
from overstory.host import PlanIssued
from overstory.people import Person
from overstory.server import create_agent_web_app

pytestmark = pytest.mark.spec('OVERSTORY-IDENTITY-R014')

CALL = '/api/enhanced/mcp/tools/call'
RESOURCE = '/api/enhanced/mcp/apps/resource'
BODIES = {
    CALL: {'server': 'sample-mcp', 'tool': 'read_notes', 'arguments': {}},
    RESOURCE: {'server': 'sample-mcp', 'uri': 'ui://sample/notes'},
}
PLAN = 'arbora_plan:' + 'a' * 48
ROLES = {
    'basic': ('person', 'tenant:acme', 'kg:read'),
    'editor': ('person', 'tenant:acme', 'kg:read', 'kg:write'),
    'administrator': ('person', 'tenant:acme', 'kg:read', 'kg:write', 'kg:admin'),
}


@pytest.fixture
def served_calls(monkeypatch) -> list[tuple[str, dict[str, Any]]]:
    calls: list[tuple[str, dict[str, Any]]] = []

    async def served(op_id: str, params: dict[str, Any], **keys: Any) -> Any:
        calls.append((op_id, {**params, 'plan_ref': keys.get('plan_ref')}))
        if params.get('tool') == 'delete_notes' and not keys.get('plan_ref'):
            raise PlanIssued(PLAN)
        return {'text': '<p>app</p>', 'mimeType': 'text/html'}

    monkeypatch.setattr(api_extensions, 'served', served)
    return calls


def _client(mock_agent: Any, roles: tuple[str, ...] | None) -> TestClient:
    """A host that says who people are; with ``roles`` None, an older one."""

    async def person(_token: str) -> Person:
        return Person(
            actor_id='usr:1', subject='s', tenant_id='acme', roles=roles or ()
        )

    app = create_agent_web_app(
        mock_agent,
        workspace_helpers={},
        listener_host='127.0.0.1',
        person_of=person if roles else None,
    )
    return TestClient(app, headers={'Authorization': 'Bearer opaque'})


@pytest.mark.parametrize('role', list(ROLES))
@pytest.mark.parametrize(
    ('path', 'operation'),
    [(CALL, 'fleet.call'), (RESOURCE, 'fleet.resources.read')],
)
def test_every_signed_in_person_reaches_the_served_operation(
    mock_agent, served_calls, role, path, operation
):
    answer = _client(mock_agent, ROLES[role]).post(path, json=BODIES[path])
    assert answer.status_code == 200, answer.text
    assert [op for op, _ in served_calls] == [operation]


@pytest.mark.parametrize('path', [CALL, RESOURCE])
def test_nobody_signed_in_reaches_nothing(mock_agent, served_calls, path):
    client = _client(mock_agent, ROLES['basic'])
    answer = client.post(path, json=BODIES[path], headers={'Authorization': ''})
    assert answer.status_code in {401, 403}
    assert served_calls == []


@pytest.mark.parametrize('path', [CALL, RESOURCE])
def test_a_call_from_another_site_is_refused(mock_agent, served_calls, path):
    client = _client(mock_agent, ROLES['administrator'])
    answer = client.post(
        path, json=BODIES[path], headers={'Origin': 'https://evil.example'}
    )
    assert answer.status_code == 403
    assert served_calls == []


@pytest.mark.parametrize(
    'path',
    [
        f'{CALL}s',
        f'{CALL}/more',
        f'{RESOURCE}s',
        '/api/enhanced/mcp/tools',
        '/api/enhanced/mcp/servers',
    ],
)
def test_a_neighbouring_path_stays_with_administrators(mock_agent, served_calls, path):
    answer = _client(mock_agent, ROLES['editor']).post(path, json=BODIES[CALL])
    assert answer.status_code == 403
    assert served_calls == []


def test_an_older_arbora_keeps_the_doors_with_administrators(
    mock_agent, served_calls, authenticated_client_factory
):
    client = _client(mock_agent, None)
    with authenticated_client_factory(client.app, scope='kg:read kg:write') as editor:
        answer = editor.post(CALL, json=BODIES[CALL])
    assert answer.status_code == 403
    assert served_calls == []


def test_a_tool_that_needs_approval_hands_the_plan_to_the_page(
    mock_agent, served_calls
):
    body = {'server': 'sample-mcp', 'tool': 'delete_notes', 'arguments': {}}
    answer = _client(mock_agent, ROLES['basic']).post(CALL, json=body)
    assert answer.status_code == 200
    assert answer.json() == {
        'isError': True,
        'error': 'Waiting for your approval in the page',
        'plan_ref': PLAN,
    }


def test_the_approved_plan_goes_with_the_same_call(mock_agent, served_calls):
    body = {'server': 'sample-mcp', 'tool': 'delete_notes', 'arguments': {'id': 1}}
    client = _client(mock_agent, ROLES['basic'])
    answer = client.post(CALL, json={**body, 'plan_ref': PLAN})
    assert answer.json()['status'] == 'success'
    assert served_calls[-1][1] == {**body, 'plan_ref': PLAN}
    assert client.post(CALL, json={**body, 'plan_ref': 'x'}).status_code == 400
