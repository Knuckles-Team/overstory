"""One real browser sign-in against one real OpenID Connect provider.

Shared by the Keycloak and the Okta journey. The installed server runs on
loopback; a browser follows the sign-in link to the provider's own login page.
"""

import asyncio
import json
import shutil
import socket
from contextlib import asynccontextmanager
from dataclasses import dataclass
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[1]


@dataclass(frozen=True)
class Provider:
    issuer: str
    jwks_uri: str
    audience: str
    client_id: str
    client_secret: str


@dataclass(frozen=True)
class LoginPage:
    """The controls of the provider's own login page."""

    username: str
    password: str
    submit: str


def loopback_socket(port: int = 0) -> tuple[socket.socket, str]:
    listener = socket.socket()
    listener.bind(('127.0.0.1', port))
    return listener, f'http://127.0.0.1:{listener.getsockname()[1]}'


def _application(monkeypatch, provider: Provider, origin: str):
    from arbora.webui_host.session_boundary import identity_factory_kwargs
    from cryptography.fernet import Fernet
    from overstory import host, oidc_session
    from overstory.server import create_agent_web_app
    from pydantic_ai import Agent
    from pydantic_ai.models.test import TestModel

    settings = oidc_session.OIDCSettings(
        client_id=provider.client_id,
        client_secret=provider.client_secret,
        issuer=provider.issuer,
        redirect_uri=origin + '/auth/callback',
        scope='openid profile email',
        session_key=Fernet.generate_key().decode(),
    )
    monkeypatch.setattr(oidc_session, 'load_settings', lambda: settings)
    monkeypatch.setenv('OVERSTORY_ACCESS_LOG_POLICY', 'disabled')
    for field, value in {
        'auth_jwt_jwks_uri': provider.jwks_uri,
        'auth_jwt_issuer': provider.issuer,
        'auth_jwt_audience': provider.audience,
        'allowed_hosts': '127.0.0.1,localhost',
        'allowed_origins': origin,
        'gateway_rate_limit': 0,
        'gateway_rate_burst': 0,
    }.items():
        monkeypatch.setattr(host.config, field, value, raising=False)

    def compose(app):
        @app.get('/api/lifecycle')
        def identity():
            actor = host.current_actor()
            return {'subject': actor.actor_id, 'authenticated': actor.authenticated}

    return create_agent_web_app(
        Agent(TestModel()),
        {'get_path': lambda value: value},
        listener_host='127.0.0.1',
        application_composer=compose,
        **identity_factory_kwargs('oidc', None, factory=create_agent_web_app),
    )


@asynccontextmanager
async def served(app, listener):
    import uvicorn

    server = uvicorn.Server(uvicorn.Config(app, log_level='warning', access_log=False))
    task = asyncio.create_task(server.serve(sockets=[listener]))
    try:
        async with asyncio.timeout(60):
            while not server.started:
                await asyncio.sleep(0.05)
        yield
    finally:
        server.should_exit = True
        await task
        listener.close()


async def browser_sign_in(origin, page: LoginPage, username, password) -> dict:
    """Sign in, read the session and sign out; the credentials go through stdin."""
    node = shutil.which('node')
    assert node, 'the browser journey needs node'
    process = await asyncio.create_subprocess_exec(
        node,
        str(REPOSITORY / 'e2e' / 'provider-sign-in.mjs'),
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
        cwd=REPOSITORY,
    )
    request = {
        'origin': origin,
        'page': vars(page),
        'username': username,
        'password': password,
    }
    async with asyncio.timeout(180):
        output, errors = await process.communicate(json.dumps(request).encode())
    assert process.returncode == 0, errors.decode()[-3000:]
    return json.loads(output)


async def sign_in_journey(
    monkeypatch, provider, page, username, password, listener, origin
):
    app = _application(monkeypatch, provider, origin)
    async with served(app, listener):
        return await browser_sign_in(origin, page, username, password)
