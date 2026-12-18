"""The workspace channel relay (OVERSTORY-IDE-R001.1) against a fake arbora channel endpoint."""

from __future__ import annotations

import asyncio
import logging
import threading
from collections.abc import Iterator
from contextlib import contextmanager
from http import HTTPStatus
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from overstory.server import WebUIAuthorizationMiddleware
from overstory.workspace_channel import (
    build_workspace_channel_router,
    is_workspace_channel_path,
)
from starlette.websockets import WebSocketDisconnect
from websockets.asyncio.server import serve

TICKET = 'arbora.channel.ticket0001'
SECRET_PAYLOAD = 'secret-terminal-bytes'  # sanitizer:ignore - synthetic payload the relay must not log


class FakeArbora:
    """A WebSocket endpoint with the admission rule of ``workspace.channel.open``: one use per ticket."""

    def __init__(self) -> None:
        self.valid = {TICKET}
        self.contacts = 0
        self.paths: list[str] = []
        self.headers: list[dict[str, str]] = []
        self.received: list[str | bytes] = []
        self.port = 0

    def process_request(self, connection: Any, request: Any) -> Any:
        self.contacts += 1
        self.paths.append(request.path)
        self.headers.append({k.lower(): v for k, v in request.headers.raw_items()})
        offered = request.headers.get('Sec-WebSocket-Protocol', '')
        if offered not in self.valid:
            return connection.respond(HTTPStatus.FORBIDDEN, 'refused\n')
        self.valid.discard(offered)  # one-use ticket
        return None

    async def handler(self, connection: Any) -> None:
        await connection.send('welcome')
        await connection.send(b'\x00\x01\x02')
        async for frame in connection:
            self.received.append(frame)
            await connection.send(frame)
            if frame == 'close-me':
                await connection.close(code=4408)


@contextmanager
def fake_arbora() -> Iterator[FakeArbora]:
    fake = FakeArbora()
    ready = threading.Event()
    stop: list[asyncio.Future[None]] = []
    loop = asyncio.new_event_loop()

    async def run() -> None:
        stop.append(loop.create_future())
        async with serve(
            fake.handler,
            '127.0.0.1',
            0,
            subprotocols=[TICKET, 'arbora.channel.ticket0002'],  # type: ignore[list-item]
            process_request=fake.process_request,
            close_timeout=1,
        ) as server:
            fake.port = next(iter(server.sockets)).getsockname()[1]
            ready.set()
            await stop[0]
            server.close(close_connections=True)

    thread = threading.Thread(
        target=lambda: loop.run_until_complete(run()), daemon=True
    )
    thread.start()
    assert ready.wait(10)
    try:
        yield fake
    finally:
        loop.call_soon_threadsafe(lambda: stop[0].set_result(None))
        thread.join(60)
        assert not thread.is_alive()
        loop.close()


def host_client(fake: FakeArbora, *, port: int | None = None) -> TestClient:
    app = FastAPI()
    base = f'http://127.0.0.1:{fake.port if port is None else port}/api/v1'
    app.include_router(build_workspace_channel_router(lambda: base))
    return TestClient(app)


URL = '/api/v1/workspaces/w1/channel/terminal'


@pytest.mark.spec('OVERSTORY-IDE-R001.1')
def test_the_open_parameters_reach_arbora_unchanged_and_a_hostile_query_is_refused() -> (
    None
):
    with fake_arbora() as fake:
        client = host_client(fake)
        with client.websocket_connect(
            f'{URL}?terminal_id=t-1&cols=80', subprotocols=[TICKET]
        ) as websocket:
            assert websocket.receive_text() == 'welcome'
        assert fake.paths == [
            '/api/v1/workspaces/w1/channel/terminal?terminal_id=t-1&cols=80'
        ]
    with fake_arbora() as fake:
        client = host_client(fake)
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect(
                f'{URL}?x=%0d%0a<script>', subprotocols=[TICKET]
            ):
                pass
        assert fake.contacts == 0


@pytest.mark.spec('OVERSTORY-IDE-R001.1')
def test_the_relay_forwards_the_upgrade_and_every_frame_unchanged(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.INFO, logger='overstory.workspace_channel')
    with fake_arbora() as fake:
        client = host_client(fake)
        with client.websocket_connect(URL, subprotocols=[TICKET]) as websocket:
            assert websocket.accepted_subprotocol == TICKET
            assert websocket.receive_text() == 'welcome'
            assert websocket.receive_bytes() == b'\x00\x01\x02'
            websocket.send_text(SECRET_PAYLOAD)
            assert websocket.receive_text() == SECRET_PAYLOAD
            websocket.send_bytes(b'\xff\x00')
            assert websocket.receive_bytes() == b'\xff\x00'
        # The path reaches arbora under its own API root, with the ticket only as the subprotocol.
        assert fake.paths == ['/api/v1/workspaces/w1/channel/terminal']
        assert ticket_in_url(fake.paths) is False
        assert fake.received == [SECRET_PAYLOAD, b'\xff\x00']
        # The relay adds no credential.
        offered = fake.headers[0]
        assert offered['sec-websocket-protocol'] == TICKET
        assert 'authorization' not in offered
        assert 'cookie' not in offered
    # It logs the kind, the workspace and the frame count, never a payload or a ticket.
    text = '\n'.join(record.getMessage() for record in caplog.records)
    assert 'kind=terminal workspace=w1' in text
    assert 'frames=6' in text
    assert SECRET_PAYLOAD not in text
    assert 'ticket0001' not in text


def ticket_in_url(paths: list[str]) -> bool:
    return any('ticket0001' in path for path in paths)


@pytest.mark.spec('OVERSTORY-IDE-R001.1')
@pytest.mark.parametrize(
    ('path', 'protocols'),
    [
        ('/api/v1/workspaces/w1/channel/pty', [TICKET]),  # unlisted kind
        ('/api/v1/workspaces/w1/channel/terminal', []),  # no ticket
        (
            '/api/v1/workspaces/w1/channel/terminal',
            ['chat'],
        ),  # not a ticket subprotocol
        (
            '/api/v1/workspaces/w1/channel/terminal',
            [TICKET, 'arbora.channel.ticket0002'],
        ),  # two tickets
        (
            '/api/v1/workspaces/w1/channel/terminal',
            ['arbora.channel.x'],
        ),  # malformed ticket
        (
            '/api/v1/workspaces/-bad/channel/terminal',
            [TICKET],
        ),  # a malformed workspace identifier
    ],
)
def test_the_relay_refuses_before_contacting_arbora(
    path: str, protocols: list[str]
) -> None:
    with fake_arbora() as fake:
        client = host_client(fake)
        with pytest.raises(WebSocketDisconnect) as refused:
            with client.websocket_connect(path, subprotocols=protocols):
                pass
        assert refused.value.code == 4403
        assert fake.contacts == 0


@pytest.mark.spec('OVERSTORY-IDE-R001.1')
def test_a_reused_ticket_is_refused_by_arbora_and_the_relay_opens_nothing() -> None:
    with fake_arbora() as fake:
        client = host_client(fake)
        with client.websocket_connect(URL, subprotocols=[TICKET]) as websocket:
            assert websocket.receive_text() == 'welcome'
        # The second use answers one refusal, which the browser reads as a refused upgrade.
        with pytest.raises(WebSocketDisconnect) as refused:
            with client.websocket_connect(URL, subprotocols=[TICKET]):
                pass
        assert refused.value.code == 4403
        assert fake.contacts == 2


@pytest.mark.spec('OVERSTORY-IDE-R001.1')
def test_an_unreachable_arbora_refuses_the_upgrade() -> None:
    with fake_arbora() as fake:
        client = host_client(fake, port=1)
        with pytest.raises(WebSocketDisconnect) as refused:
            with client.websocket_connect(URL, subprotocols=[TICKET]):
                pass
        assert refused.value.code == 4403


@pytest.mark.spec('OVERSTORY-IDE-R001.1')
def test_an_application_close_from_arbora_reaches_the_browser() -> None:
    with fake_arbora() as fake:
        client = host_client(fake)
        with client.websocket_connect(URL, subprotocols=[TICKET]) as websocket:
            websocket.receive_text()
            websocket.receive_bytes()
            websocket.send_text('close-me')
            assert websocket.receive_text() == 'close-me'
            with pytest.raises(WebSocketDisconnect) as closed:
                websocket.receive_text()
            assert closed.value.code == 4408


@pytest.mark.spec('OVERSTORY-IDE-R001.1')
def test_only_the_relay_path_pattern_has_the_read_floor() -> None:
    assert is_workspace_channel_path('/api/v1/workspaces/w1/channel/watch')
    assert not is_workspace_channel_path('/api/v1/workspaces/w1/channel/other')
    assert not is_workspace_channel_path('/api/v1/workspaces/w1/channel/watch/x')
    assert not is_workspace_channel_path('/api/v1/workspaces/../channel/watch')
    floor = WebUIAuthorizationMiddleware._required_websocket_scope
    # The ticket is the admission; the host still demands a signed-in session with a read scope and a trusted origin.
    assert floor('/api/v1/workspaces/w1/channel/terminal') == 'kg:read'
    assert floor('/ws/browser-control') == 'kg:write'
