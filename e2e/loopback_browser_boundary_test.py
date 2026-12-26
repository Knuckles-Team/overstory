"""The server starts with the browser boundary that the real arbora issues.

Runs in the venv of ``scripts/loopback-arbora-venv.sh``: arbora builds the
boundary itself, from its own channel owner and a real engine process.
"""

import asyncio
import json
import os
import socket
import subprocess
import time
from argparse import Namespace
from contextlib import asynccontextmanager
from dataclasses import replace

import pytest

pytestmark = pytest.mark.spec('OVERSTORY-IDENTITY-R003.1.4')

_LOOPBACK = '127.0.0.1'


def _free_port() -> int:
    with socket.socket() as probe:
        probe.bind((_LOOPBACK, 0))
        return int(probe.getsockname()[1])


def _wait_for_engine(process: subprocess.Popen[bytes], port: int) -> None:
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        assert process.poll() is None, 'the engine stopped during start'
        with socket.socket() as probe:
            if probe.connect_ex((_LOOPBACK, port)) == 0:
                return
        time.sleep(0.1)
    raise AssertionError('the engine did not open its port')


@pytest.fixture
def anonymous_mode(monkeypatch):
    from arbora.core.settings import RuntimeConfig
    from arbora.security import anonymous

    monkeypatch.setattr(anonymous, '_ACTIVE_MODE', None)
    monkeypatch.setenv('ARBORA_AUTH_MODE', 'none')
    monkeypatch.setenv('ALLOWED_HOSTS', _LOOPBACK)
    monkeypatch.setenv('OVERSTORY_ACCESS_LOG_POLICY', 'disabled')
    for name in ('AUTH_JWT_JWKS_URI', 'AUTH_JWT_ISSUER', 'AUTH_JWT_AUDIENCE'):
        monkeypatch.delenv(name, raising=False)
    anonymous.validate_startup(
        Namespace(host=_LOOPBACK, auth_type='none'), RuntimeConfig()
    )


@pytest.fixture
def engine_port(tmp_path):
    from medulla.server_binary import resolve_server_binary

    port = _free_port()
    process = subprocess.Popen(
        [
            str(resolve_server_binary()),
            '--auth-mode',
            'none',
            '--tcp-only',
            '--tcp-addr',
            f'{_LOOPBACK}:{port}',
            '--persist-dir',
            str(tmp_path / 'store'),
        ],
        env={'PATH': os.environ['PATH'], 'HOME': str(tmp_path), 'LANG': 'C.UTF-8'},
    )
    try:
        _wait_for_engine(process, port)
        yield port
    finally:
        process.terminate()
        process.wait(timeout=20)


@asynccontextmanager
async def _arbora_boundary(engine_port, tmp_path, origin):
    """The one object arbora issues for its own configured channel owner."""
    from arbora.access.action_policy import ActionPolicy
    from arbora.epistemic import EpistemicClientPool
    from arbora.identity.local_browser import LocalBrowserTransport
    from arbora.local_browser_boundary import local_browser_boundary
    from arbora.local_browser_channel import LocalBrowserChannelOwner
    from arbora.mcp_server.served_engine import ServedEngine
    from arbora.security import anonymous
    from arbora.security.session import use_session
    from medulla import MedullaClient

    pool = EpistemicClientPool(
        MedullaClient.connect, tcp_addr=f'{_LOOPBACK}:{engine_port}'
    )
    session = replace(anonymous.session(), graph='__commons__')
    policy_path = tmp_path / 'policy.json'
    policy_path.write_text('{"rules": []}')
    try:
        with use_session(session):
            engine = ServedEngine(pool)
            await engine.browser_control_state._call_async(
                lambda client: client.tenants.create('tenant__local'),
                required_scope='kg:write',
                session=session,
            )
            yield local_browser_boundary(
                LocalBrowserChannelOwner(
                    engine,
                    ActionPolicy(engine, policy_path=policy_path),
                    LocalBrowserTransport(origin),
                )
            )
    finally:
        await pool.close()


def _app(boundary):
    from overstory.server import create_agent_web_app
    from pydantic_ai import Agent
    from pydantic_ai.models.test import TestModel

    return create_agent_web_app(
        Agent(TestModel()),
        {'get_path': lambda value: value},
        listener_host=_LOOPBACK,
        auth_mode='none',
        local_browser_boundary=boundary,
    )


@asynccontextmanager
async def _served(app, port):
    import uvicorn

    server = uvicorn.Server(
        uvicorn.Config(
            app, host=_LOOPBACK, port=port, lifespan='off', log_level='error'
        )
    )
    task = asyncio.create_task(server.serve())
    try:
        async with asyncio.timeout(20):
            while not server.started:
                await asyncio.sleep(0.01)
        yield
    finally:
        server.should_exit = True
        await task


# spec: OVERSTORY-IDENTITY-R003.1.4
@pytest.mark.usefixtures('anonymous_mode')
async def test_a_start_with_the_issued_boundary_serves_its_channel(
    engine_port, tmp_path
):
    from websockets.asyncio.client import connect

    port = _free_port()
    origin = f'http://{_LOOPBACK}:{port}'
    async with _arbora_boundary(engine_port, tmp_path, origin) as boundary:
        async with _served(_app(boundary), port):
            uri = f'ws://{_LOOPBACK}:{port}{_channel_path()}'
            async with connect(uri, origin=origin) as channel:
                ready = json.loads(await channel.recv())
                assert ready['type'] == 'local_channel_ready'
                assert ready['operation_authority'] is False
                await channel.send('{"type":"ping"}')
                assert json.loads(await channel.recv()) == {'type': 'pong'}


def _channel_path() -> str:
    from arbora.client.browser_boundary import LOCAL_BROWSER_PATH

    return LOCAL_BROWSER_PATH


# spec: OVERSTORY-IDENTITY-R003.1.4
@pytest.mark.usefixtures('anonymous_mode')
async def test_the_issued_boundary_is_refused_in_every_other_mode(
    engine_port, tmp_path
):
    from overstory.local_browser_boundary import validate_local_browser_boundary

    async with _arbora_boundary(engine_port, tmp_path, 'http://127.0.0.1:1') as issued:
        for mode in ('required', 'eg', 'oidc'):
            with pytest.raises(RuntimeError, match='requires explicit none mode'):
                validate_local_browser_boundary(issued, mode)


# spec: OVERSTORY-IDENTITY-R003.1.4
def test_an_object_the_host_did_not_issue_is_refused_with_its_own_message():
    from overstory.local_browser_boundary import validate_local_browser_boundary

    with pytest.raises(RuntimeError, match='must be issued by the arbora host'):
        validate_local_browser_boundary(object(), 'none')
