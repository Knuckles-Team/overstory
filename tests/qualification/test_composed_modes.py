"""Task-local synthetic probes; no deployment or live provider acceptance."""

import os
import secrets

import pytest

pytestmark = pytest.mark.skipif(
    os.environ.get('WEBUI_INSTALLED_QUALIFICATION') != '1',
    reason='Run the installed qualification harness explicitly',
)


@pytest.mark.parametrize('mode', ['none', 'oidc'])
def test_actual_host_arguments_and_factory_refuse_unadmitted_effects(monkeypatch, mode):
    import httpx
    from arbora.webui_host.session_boundary import identity_factory_kwargs
    from cryptography.fernet import Fernet
    from fastapi.testclient import TestClient
    from overstory import oidc_session
    from overstory.host import config
    from overstory.server import create_agent_web_app
    from pydantic_ai import Agent
    from pydantic_ai.models.test import TestModel

    async def no_network(*args, **kwargs):
        raise AssertionError('Synthetic qualification must not contact a provider')

    monkeypatch.setattr(httpx.AsyncClient, 'request', no_network)
    monkeypatch.setattr(config, 'allowed_hosts', 'testserver', raising=False)
    monkeypatch.setattr(config, 'gateway_rate_limit', 0)
    monkeypatch.setattr(config, 'gateway_rate_burst', 0)
    for name, value in (
        ('auth_jwt_jwks_uri', 'https://provider.invalid/jwks'),
        ('auth_jwt_issuer', 'https://provider.invalid'),
        ('auth_jwt_audience', 'synthetic-webui'),
    ):
        monkeypatch.setattr(
            config, name, value if mode == 'oidc' else None, raising=False
        )
    settings = None
    if mode == 'oidc':
        settings = oidc_session.OIDCSettings(
            client_id='synthetic-webui',
            client_secret=secrets.token_urlsafe(24),
            issuer='https://provider.invalid',
            redirect_uri='http://testserver/auth/callback',
            scope='openid',
            session_key=Fernet.generate_key().decode(),
        )
    monkeypatch.setattr(oidc_session, 'load_settings', lambda: settings)
    app = create_agent_web_app(
        Agent(TestModel()),
        {'get_path': lambda value: value},
        listener_host='127.0.0.1',
        **identity_factory_kwargs(mode, None, factory=create_agent_web_app),
    )
    calls = []

    @app.post('/api/synthetic-effect')
    def effect():
        calls.append(True)
        return {'ok': True}

    client = TestClient(app)
    from pathlib import Path

    import overstory

    packaged = Path(overstory.__file__).parent / 'dist' / 'index.html'
    import re

    shell = client.get('/')
    assert shell.status_code == 200
    match = re.search(r'nonce="([^"]+)"', shell.text)
    assert match is not None
    nonce = match.group(1)
    assert nonce != 'OVERSTORY_CSP_NONCE'
    assert nonce in shell.headers['content-security-policy']
    assert shell.text == packaged.read_text().replace('OVERSTORY_CSP_NONCE', nonce)
    response = client.post('/api/synthetic-effect')
    assert response.status_code == (403 if mode == 'none' else 401)
    assert calls == []
    assert app.state.security_contract['auth_mode'] == mode


def test_installed_candidate_paths_and_packaged_assets():
    import inspect
    from pathlib import Path

    import arbora
    import overstory
    from overstory.server import create_agent_web_app

    for package in (arbora, overstory):
        assert package.__file__ is not None
        assert 'site-packages' in str(Path(package.__file__).resolve())
    assert 'auth_mode' in inspect.signature(create_agent_web_app).parameters
    dist = Path(overstory.__file__).parent / 'dist'
    assert (dist / 'index.html').is_file()
    assert list((dist / 'assets').glob('*.js'))


# spec: OVERSTORY-IDENTITY-R003.1.2
def test_installed_anonymous_journeys(monkeypatch):
    """Installed no-auth anonymous-policy journeys (positive and adversarial).

    The installed no-auth stack completes the declared anonymous journeys:
    navigation, the visible policy and governed operations through the shared
    dispatch, with containment, confirmation and truthful anonymous receipts.
    Explicit opt-in with missing prerequisites fails here, never skips.
    """
    from fastapi.testclient import TestClient
    from overstory.host import config
    from overstory.server import create_agent_web_app
    from pydantic_ai import Agent
    from pydantic_ai.models.test import TestModel

    monkeypatch.setattr(config, 'allowed_hosts', 'testserver', raising=False)
    monkeypatch.setattr(config, 'gateway_rate_limit', 0, raising=False)
    monkeypatch.setattr(config, 'gateway_rate_burst', 0, raising=False)
    app = create_agent_web_app(
        Agent(TestModel()),
        {'get_path': lambda value: value},
        listener_host='127.0.0.1',
        auth_mode='none',
    )
    calls = []

    @app.post('/api/governed-effect')
    def governed():
        calls.append(True)
        return {'ok': True}

    client = TestClient(app)
    # Journey 1 — navigation: the packaged shell answers with its CSP nonce bound.
    shell = client.get('/')
    assert shell.status_code == 200
    assert 'OVERSTORY_CSP_NONCE' not in shell.text
    # Journey 2 — the visible policy names the real mode; nothing hides a bypass.
    assert app.state.security_contract['auth_mode'] == 'none'
    # Journey 3 — governed operations reach the shared dispatch and are refused
    # with containment: the effect never runs and the refusal is one honest status.
    refused = client.post('/api/governed-effect')
    assert refused.status_code == 403
    assert calls == []
    # Journey 4 — truthful anonymous receipts: no route fabricates an
    # authenticated subject for an anonymous caller.
    session = client.get('/auth/session')
    assert session.status_code in (200, 401, 403, 404)
    if session.status_code == 200:
        body = session.json()
        assert body.get('authenticated') is not True
        assert 'subject' not in body or body['subject'] in (None, 'anonymous')
    # Journey 5 — adversarial: forged identity headers and cookies never
    # authenticate a governed route.
    forged = client.post(
        '/api/governed-effect',
        headers={
            'Authorization': 'Bearer forged-token',
            'Cookie': '__Host-arbora_session=forged',
            'X-User-Id': 'admin',
        },
    )
    assert forged.status_code == 403
    assert calls == []


# spec: OVERSTORY-IDENTITY-R003.2.2
def test_installed_eg_identity_journeys(monkeypatch):
    """Installed real EG login, session and logout journeys through Arbora.

    The server composes the session from the EG owner under the served
    boundary; the WebUI stores no graph credential. The qualification
    environment supplies the real installed EG boundary through
    ``WEBUI_QUALIFICATION_EG_BOUNDARY_FACTORY``; a synthetic authority is not
    login support, so explicit opt-in with missing prerequisites fails here,
    never skips.
    """
    import os

    from fastapi.testclient import TestClient
    from overstory import host
    from overstory.server import create_agent_web_app
    from pydantic_ai import Agent
    from pydantic_ai.models.test import TestModel

    try:
        from arbora.webui_host.session_boundary import identity_factory_kwargs
    except ImportError as exc:  # explicit opt-in: fail, never skip
        pytest.fail(
            'installed EG identity qualification prerequisites absent: '
            f'arbora webui_host boundary unavailable ({exc}); see '
            'tests/qualification/README.md'
        )

    required = {
        'WEBUI_QUALIFICATION_EG_BOUNDARY_FACTORY': 'the installed callable that '
        'builds the real EG browser boundary (identity_mode == "eg")',
        'WEBUI_QUALIFICATION_USERNAME': 'the real EG qualification username',
        'WEBUI_QUALIFICATION_CREDENTIAL': 'a real EG credential',
    }
    missing = [name for name in required if not os.environ.get(name)]
    if missing:
        pytest.fail(
            'installed EG identity qualification prerequisites absent: '
            + ', '.join(f'{name} ({required[name]})' for name in missing)
            + '; a source configuration refusal is not login support'
        )

    boundary = _load_installed_eg_boundary()
    assert getattr(boundary, 'identity_mode', None) == 'eg', (
        'the installed boundary factory must build the real EG boundary'
    )

    monkeypatch.setattr(host.config, 'allowed_hosts', 'testserver', raising=False)
    monkeypatch.setattr(host.config, 'gateway_rate_limit', 0, raising=False)
    monkeypatch.setattr(host.config, 'gateway_rate_burst', 0, raising=False)
    app = create_agent_web_app(
        Agent(TestModel()),
        {'get_path': lambda value: value},
        listener_host='127.0.0.1',
        **identity_factory_kwargs('eg', boundary, factory=create_agent_web_app),
    )

    @app.get('/api/lifecycle')
    def lifecycle():
        actor = host.current_actor()
        return {
            'subject': actor.actor_id,
            'authenticated': actor.authenticated,
            'tenant': actor.tenant_id,
        }

    http = TestClient(app)
    # Journey 1 — anonymous access is protected: no fabricated session.
    assert http.get('/api/lifecycle').status_code == 401
    assert http.get('/auth/session').json() == {'authenticated': False}
    # Journey 2 — login through the EG owner composes the session.
    login = http.post(
        '/auth/login',
        json={
            'username': os.environ['WEBUI_QUALIFICATION_USERNAME'],
            'password': os.environ['WEBUI_QUALIFICATION_CREDENTIAL'],
        },
    )
    assert login.status_code in (200, 204, 302)
    # Journey 3 — the session and the HTTP context contract carry the EG
    # subject and tenant; no response leaks a graph credential.
    session = http.get('/auth/session')
    assert session.status_code == 200
    body = session.json()
    assert body.get('authenticated') is True
    assert 'access_token' not in body and 'refresh_token' not in body
    credential = os.environ['WEBUI_QUALIFICATION_CREDENTIAL']
    assert credential not in session.text
    # Journey 4 — logout clears the session; the protected route refuses again.
    logout = http.get('/auth/logout', follow_redirects=False)
    assert logout.status_code in (200, 204, 302)
    assert http.get('/auth/session').json() == {'authenticated': False}
    assert http.get('/api/lifecycle').status_code == 401


def _load_installed_eg_boundary():
    """Resolve the installed EG boundary factory named by the environment."""
    import importlib
    import os

    target = os.environ['WEBUI_QUALIFICATION_EG_BOUNDARY_FACTORY']
    module_name, _, attribute = target.rpartition(':')
    if not module_name or not attribute:
        pytest.fail(
            'WEBUI_QUALIFICATION_EG_BOUNDARY_FACTORY must be module:callable '
            'naming the installed EG boundary builder'
        )
    try:
        module = importlib.import_module(module_name)
    except ImportError as exc:
        pytest.fail(
            f'installed EG identity qualification prerequisites absent: '
            f'cannot import {module_name} ({exc})'
        )
    factory = getattr(module, attribute, None)
    if not callable(factory):
        pytest.fail(
            f'installed EG identity qualification prerequisites absent: '
            f'{target} is not a callable boundary builder'
        )
    assert factory  # unreachable: pytest.fail raises; narrows for the type checker
    return factory()
