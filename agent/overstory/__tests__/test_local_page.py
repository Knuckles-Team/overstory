"""Without a sign-in the host's secret, not the address, makes the person (R015)."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from fastapi import WebSocket
from fastapi.testclient import TestClient
from overstory.host import config, current_actor
from overstory.people import Person, PersonRefused
from overstory.public_shell import PublicShell
from overstory.server import create_agent_web_app
from starlette.websockets import WebSocketDisconnect

pytestmark = pytest.mark.spec('OVERSTORY-IDENTITY-R015')

HEADER = {'X-Arbora-Page-Session': 'good'}


class Host:
    """Knows one page session, and changes the code ``once`` for it."""

    async def person(self, scope: Any) -> Person:
        if (b'x-arbora-page-session', b'good') not in scope['headers']:
            raise PersonRefused(401, 'LOCAL_SECRET_REQUIRED', 'Run: arbora open')
        return Person(
            actor_id='anonymous',
            subject='anonymous',
            tenant_id='local',
            roles=('kg:admin', 'kg:read', 'kg:write'),
        )

    async def exchange(self, scope: Any, receive: Any, send: Any) -> bool:
        await send({'type': 'http.response.start', 'status': 200, 'headers': []})
        await send({'type': 'http.response.body', 'body': b'{"session":"good"}'})
        return True


@pytest.fixture(name='client')
def _client(mock_agent: Any, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    for name in ('auth_jwt_jwks_uri', 'auth_jwt_issuer', 'auth_jwt_audience'):
        monkeypatch.setattr(config, name, None)

    async def operation() -> dict[str, Any]:
        return {'actor': current_actor().actor_id}

    async def page() -> str:
        return current_actor().actor_id

    async def socket(websocket: WebSocket) -> None:
        await websocket.accept()
        await websocket.send_text(current_actor().actor_id)
        await websocket.close()

    def compose(app: Any) -> None:
        app.add_api_route('/api/v1/ops/chats.list', operation, methods=['POST'])
        app.add_api_route('/fixture-page', page, methods=['GET'])
        app.add_api_websocket_route('/ws/fixture', socket)

    app = create_agent_web_app(
        mock_agent,
        workspace_helpers={},
        listener_host='127.0.0.1',
        auth_mode='none',
        application_composer=compose,
        local_entry=Host(),
    )
    return TestClient(app)


def test_the_page_with_the_secret_is_the_local_person(client):
    assert client.post('/local/session', json={'code': 'once'}).json() == {
        'session': 'good'
    }
    called = client.post('/api/v1/ops/chats.list', json={}, headers=HEADER)
    assert called.json() == {'actor': 'anonymous'}
    session = client.get('/auth/session', headers=HEADER).json()
    assert (session['authenticated'], session['mode']) == (True, 'none')
    assert session['webui_role'] == 'admin'
    with client.websocket_connect('/ws/fixture', headers=HEADER) as socket:
        assert socket.receive_text() == 'anonymous'


def test_another_program_on_the_computer_gets_nothing(client):
    for refused in (
        client.post('/api/v1/ops/chats.list', json={}),
        client.get('/api/enhanced/config'),
        client.post('/api/chats/messages', json={}),
    ):
        assert refused.status_code == 401
        assert refused.json()['code'] == 'LOCAL_SECRET_REQUIRED'
    session = client.get('/auth/session').json()
    assert session['authenticated'] is False
    assert session['refusal'] == {
        'code': 'LOCAL_SECRET_REQUIRED',
        'message': 'Run: arbora open',
    }
    with pytest.raises(WebSocketDisconnect) as closed:
        with client.websocket_connect('/ws/fixture'):
            pass
    assert closed.value.code == 4401


def test_the_page_itself_and_the_health_answer_need_no_secret(client, monkeypatch):
    # The built page is not part of a source checkout, so the shell is a stand-in.
    shell = PublicShell(Path('unused'), lambda _path: False, None)
    client.app.state.public_shell = shell
    monkeypatch.setattr(shell, 'admits', lambda scope: scope['path'] == '/fixture-page')
    assert client.get('/fixture-page').text == '"public-shell"'
    assert client.get('/health').status_code == 200


def test_a_local_entry_belongs_to_the_mode_without_a_sign_in(mock_agent):
    with pytest.raises(RuntimeError, match='no-auth mode'):
        create_agent_web_app(
            mock_agent,
            workspace_helpers={},
            listener_host='127.0.0.1',
            local_entry=Host(),
        )


def test_the_host_decides_where_a_page_with_a_secret_listens(mock_agent, monkeypatch):
    """In a container the listener is wide, and the secret still guards each request."""
    for name in ('auth_jwt_jwks_uri', 'auth_jwt_issuer', 'auth_jwt_audience'):
        monkeypatch.setattr(config, name, None)
    monkeypatch.setattr(config, 'allowed_hosts', 'arbora.example')
    monkeypatch.setenv('OVERSTORY_ACCESS_LOG_POLICY', 'disabled')
    wide: dict[str, Any] = {
        'workspace_helpers': {},
        'listener_host': '0.0.0.0',
        'auth_mode': 'none',
    }
    app = create_agent_web_app(mock_agent, **wide, local_entry=Host())
    page = TestClient(app, base_url='http://arbora.example')
    assert page.get('/auth/session', headers=HEADER).json()['authenticated'] is True
    assert page.get('/auth/session').json()['authenticated'] is False
    assert page.post('/api/v1/ops/chats.list', json={}).status_code == 401
    other = TestClient(app, base_url='http://other.example')
    assert other.get('/auth/session', headers=HEADER).status_code == 400
    with pytest.raises(RuntimeError, match='loopback'):
        create_agent_web_app(mock_agent, **wide)
