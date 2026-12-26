"""A real browser signs in through a real Okta organisation.

Okta has no throwaway server, so no job runs this file. Run it by hand with a
test organisation whose application allows the callback
``http://127.0.0.1:<OKTA_TEST_PORT>/auth/callback``; it fails when a setting is
missing.
"""

import os

import pytest
from provider_sign_in import LoginPage, Provider, loopback_socket, sign_in_journey

LOGIN_PAGE = LoginPage(
    'input[name="identifier"]',
    'input[name="credentials.passcode"]',
    'input[type="submit"]',
)


# spec: OVERSTORY-IDENTITY-R003.3.2
@pytest.mark.spec('OVERSTORY-IDENTITY-R003.3.2')
async def test_a_browser_signs_in_through_okta(monkeypatch):
    issuer = os.environ['OKTA_ISSUER_URL'].rstrip('/')
    provider = Provider(
        issuer=issuer,
        jwks_uri=issuer + '/v1/keys',
        audience=os.environ.get('OKTA_AUDIENCE', os.environ['OKTA_CLIENT_ID']),
        client_id=os.environ['OKTA_CLIENT_ID'],
        client_secret=os.environ['OKTA_CLIENT_SECRET'],
    )
    listener, origin = loopback_socket(int(os.environ['OKTA_TEST_PORT']))
    seen = await sign_in_journey(
        monkeypatch,
        provider,
        LOGIN_PAGE,
        os.environ['OKTA_TEST_USERNAME'],
        os.environ['OKTA_TEST_PASSWORD'],
        listener,
        origin,
    )
    assert seen['session']['body']['authenticated'] is True
    assert seen['lifecycle']['body']['authenticated'] is True
