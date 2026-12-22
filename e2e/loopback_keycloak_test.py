"""A real browser signs in through a real Keycloak started for this test.

The container, its realm, its client and its user exist only for the test. No
provider address is read from the environment, so it can never reach another one.
"""

import importlib.util
import secrets
import subprocess
import time

import httpx
import pytest
from provider_sign_in import (
    REPOSITORY,
    LoginPage,
    Provider,
    loopback_socket,
    sign_in_journey,
)

IMAGE = (
    'quay.io/keycloak/keycloak:26.8.4'
    '@sha256:787cf57bff6f1b363a17e15bb87e08b9807159c67c22dc643cf794b740157504'
)
CLIENT = 'overstory-qualification'
LOGIN_PAGE = LoginPage('#username', '#password', '#kc-login')


def _docker(*arguments: str, **options) -> str:
    result = subprocess.run(
        ['docker', *arguments], check=True, capture_output=True, text=True, **options
    )
    return result.stdout.strip()


def _wait_until_ready(url: str) -> None:
    deadline = time.monotonic() + 240
    while time.monotonic() < deadline:
        try:
            if httpx.get(url, timeout=5).status_code == 200:
                return
        except httpx.TransportError:
            pass
        time.sleep(1)
    raise AssertionError('Keycloak did not become ready')


@pytest.fixture
def keycloak(monkeypatch):
    """The provisioner of this repository, bound to a throwaway Keycloak."""
    password = secrets.token_urlsafe(24)
    container = _docker(
        'run',
        '--detach',
        '--rm',
        '--publish',
        '127.0.0.1::8080',
        '--env',
        'KC_BOOTSTRAP_ADMIN_USERNAME=admin',
        '--env',
        'KC_BOOTSTRAP_ADMIN_PASSWORD',
        IMAGE,
        'start-dev',
        env={
            'PATH': '/usr/bin:/bin:/usr/local/bin',
            'KC_BOOTSTRAP_ADMIN_PASSWORD': password,
        },
    )
    try:
        address = _docker('port', container, '8080/tcp').splitlines()[0]
        url = f'http://{address}'
        _wait_until_ready(f'{url}/realms/master')
        monkeypatch.setenv('KEYCLOAK_URL', url)
        monkeypatch.setenv('KEYCLOAK_REALM', 'qualification')
        monkeypatch.setenv('KEYCLOAK_ADMIN_REALM', 'master')
        monkeypatch.setenv('KEYCLOAK_ADMIN_USER', 'admin')
        monkeypatch.setenv('KEYCLOAK_ADMIN_PASSWORD', password)
        yield _provisioner(url)
    finally:
        _docker('rm', '--force', container)


def _provisioner(url: str):
    path = REPOSITORY / 'scripts' / 'provision_identity.py'
    spec = importlib.util.spec_from_file_location('provision_identity', path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    assert module.KEYCLOAK_URL == url
    return module


def _create_realm_and_user(keycloak, token: str) -> tuple[str, str]:
    username = 'qualification-user'
    password = secrets.token_urlsafe(24)
    keycloak._kc(
        'POST',
        '/admin/realms',
        token,
        {'realm': keycloak.REALM, 'enabled': True, 'sslRequired': 'none'},
    )
    keycloak._kc(
        'POST',
        f'/admin/realms/{keycloak.REALM}/users',
        token,
        {
            'username': username,
            'enabled': True,
            'email': 'qualification@example.com',
            'emailVerified': True,
            'firstName': 'Qualification',
            'lastName': 'User',
            'credentials': [
                {'type': 'password', 'value': password, 'temporary': False}
            ],
        },
    )
    return username, password


def _provision_client(keycloak, token: str, origin: str) -> Provider:
    keycloak._ensure_fleet_scope(token, dry_run=False)
    client = keycloak._reconcile_client(
        token,
        {
            'clientId': CLIENT,
            'enabled': True,
            'protocol': 'openid-connect',
            'publicClient': False,
            'clientAuthenticatorType': 'client-secret',
            'standardFlowEnabled': True,
            'redirectUris': [origin + '/auth/callback'],
            'webOrigins': [origin],
            'defaultClientScopes': [
                'web-origins',
                'acr',
                'profile',
                'roles',
                'email',
                keycloak.FLEET_SCOPE,
            ],
            'attributes': {'post.logout.redirect.uris': origin + '/*'},
        },
        dry_run=False,
    )
    issuer = f'{keycloak.KEYCLOAK_URL}/realms/{keycloak.REALM}'
    return Provider(
        issuer=issuer,
        jwks_uri=f'{issuer}/protocol/openid-connect/certs',
        audience=keycloak.FLEET_SCOPE,
        client_id=CLIENT,
        client_secret=keycloak._client_secret(token, client['id']),
    )


# spec: OVERSTORY-IDENTITY-R001
# spec: OVERSTORY-IDENTITY-R003.3.2
@pytest.mark.spec('OVERSTORY-IDENTITY-R001')
@pytest.mark.spec('OVERSTORY-IDENTITY-R003.3.2')
async def test_a_browser_signs_in_and_out_through_keycloak(monkeypatch, keycloak):
    token = keycloak._admin_token()
    username, password = _create_realm_and_user(keycloak, token)
    listener, origin = loopback_socket()
    provider = _provision_client(keycloak, token, origin)
    seen = await sign_in_journey(
        monkeypatch, provider, LOGIN_PAGE, username, password, listener, origin
    )
    assert seen['before']['status'] == 401
    assert seen['session']['body']['authenticated'] is True
    assert not {'access_token', 'refresh_token'} & set(seen['session']['body'])
    assert seen['lifecycle']['status'] == 200
    assert seen['lifecycle']['body']['authenticated'] is True
    assert seen['after']['status'] == 401
