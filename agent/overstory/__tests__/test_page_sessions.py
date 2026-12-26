"""A sign-out ends the session itself, not only the cookie of one browser."""

from __future__ import annotations

import json
import secrets
import time
from typing import Any

import pytest
from overstory.oidc_session import (
    LOGOUT_PATH,
    OIDCBrowserSessionMiddleware,
    OIDCConfigurationError,
    OIDCSettings,
    _session_cookie_headers,
)
from overstory.open_connection import SIGNED_OUT_CLOSE, OpenConnection
from overstory.page_sessions import LIVE_ANSWER_S, PageSessions
from overstory.people import People, Person, PersonRefused

pytestmark = pytest.mark.spec('OVERSTORY-IDENTITY-R016')


class Host:
    """Arbora's sessions: the secret of each names its person."""

    def __init__(self) -> None:
        self.live = {'secret': 'usr:1'}
        self.fault: Exception | None = None
        self.asked = 0

    async def open(self, token: str) -> tuple[str, str]:
        if self.fault:
            raise self.fault
        self.live['secret'] = 'usr:1'
        return 'usr:1', 'secret'

    async def holder(self, secret: str) -> str | None:
        self.asked += 1
        if self.fault:
            raise self.fault
        return self.live.get(secret)

    async def end(self, secret: str, token: str) -> None:
        if self.fault:
            raise self.fault
        self.live.pop(secret, None)


class Arbora:
    """Who the bearer is; the token that a sign-out ended is refused."""

    def __init__(self, ended: str = '') -> None:
        self.ended = ended

    async def __call__(self, token: str) -> Person:
        if token == self.ended:
            raise PersonRefused(401, 'TOKEN_SUPERSEDED', 'Sign in again.')
        return Person(actor_id='usr:1', subject='ada', tenant_id='acme')


class Browser:
    """One browser with its cookie, in front of an application that notes the bearer."""

    def __init__(self, host: Host, settings: OIDCSettings, arbora: Any = None) -> None:
        self.now = 1_000.0
        self.reached: list[str] = []
        self.gate = OIDCBrowserSessionMiddleware(
            self._application,
            settings=settings,
            sessions=PageSessions(host, clock=lambda: self.now),
            people=People(arbora or Arbora(), clock=lambda: self.now),
        )
        self.cookie = self._cookie(
            {
                'access_token': 'token-1',
                'refresh_token': 'renewal',
                'expires_at': time.time() + 600,
                'host_session': 'secret',
                'host_person': 'usr:1',
            }
        )

    async def _application(self, scope: Any, _receive: Any, send: Any) -> None:
        held = dict(scope['headers']).get(b'authorization', b'').decode()
        self.reached.append(held)
        await send({'type': 'http.response.start', 'status': 200, 'headers': []})
        await send({'type': 'http.response.body', 'body': b'ok'})

    def _cookie(self, session: dict[str, Any]) -> bytes:
        pairs = [
            value.split(b';')[0]
            for _name, value in _session_cookie_headers(
                self.gate._seal(session), secure=False
            )
        ]
        return b'; '.join(pair for pair in pairs if pair.split(b'=', 1)[1])

    async def get(self, path: str = '/api/x') -> tuple[int, bytes]:
        sent: list[dict[str, Any]] = []

        async def send(message: dict[str, Any]) -> None:
            sent.append(message)

        scope = {
            'type': 'http',
            'method': 'GET',
            'path': path,
            'query_string': b'',
            'scheme': 'http',
            'headers': [(b'cookie', self.cookie)],
        }
        await self.gate(scope, None, send)
        return sent[0]['status'], b''.join(m.get('body', b'') for m in sent[1:])


@pytest.fixture
def settings(monkeypatch: pytest.MonkeyPatch) -> OIDCSettings:
    from cryptography.fernet import Fernet

    async def endpoints(_self: Any) -> dict[str, Any]:
        return {}

    monkeypatch.setattr(OIDCBrowserSessionMiddleware, '_endpoints', endpoints)
    return OIDCSettings(
        client_id='overstory',
        client_secret=secrets.token_hex(8),
        issuer='https://idp.example.test',
        redirect_uri='http://webui.example.test/auth/callback',
        scope='openid',
        session_key=Fernet.generate_key().decode('ascii'),
    )


@pytest.mark.asyncio
async def test_a_copied_cookie_opens_nothing_after_the_sign_out(
    settings: OIDCSettings,
) -> None:
    host = Host()
    browser = Browser(host, settings)
    assert await browser.get() == (200, b'ok')
    assert (await browser.get(LOGOUT_PATH))[0] in {302, 303, 307}
    await browser.get()
    assert browser.reached == ['Bearer token-1', '']
    # Another instance, or the same one after a restart, asks the host as well.
    other = Browser(host, settings)
    other.cookie = browser.cookie
    await other.get()
    assert other.reached == ['']


@pytest.mark.asyncio
async def test_a_provider_that_is_away_does_not_hold_up_the_sign_out(
    settings: OIDCSettings, monkeypatch: pytest.MonkeyPatch
) -> None:
    host = Host()
    browser = Browser(host, settings)
    ended_before_the_provider: list[bool] = []

    async def away(_self: Any) -> dict[str, Any]:
        ended_before_the_provider.append(await host.holder('secret') is None)
        raise OIDCConfigurationError('no answer')

    monkeypatch.setattr(OIDCBrowserSessionMiddleware, '_endpoints', away)
    assert (await browser.get(LOGOUT_PATH))[0] in {302, 303, 307}
    assert ended_before_the_provider == [True]
    await browser.get()
    assert 'Bearer token-1' not in browser.reached


@pytest.mark.asyncio
async def test_another_instance_serves_an_ended_session_for_seconds_at_most(
    settings: OIDCSettings,
) -> None:
    host = Host()
    here, there = Browser(host, settings), Browser(host, settings)
    there.cookie = here.cookie
    await there.get()
    await here.get(LOGOUT_PATH)
    there.now += LIVE_ANSWER_S
    await there.get()
    assert there.reached == ['Bearer token-1', '']


@pytest.mark.asyncio
async def test_a_sign_out_that_fails_says_so_and_keeps_the_cookie(
    settings: OIDCSettings,
) -> None:
    host = Host()
    browser = Browser(host, settings)
    host.fault = RuntimeError('address of the engine')
    status, body = await browser.get(LOGOUT_PATH)
    assert status == 503
    assert json.loads(body)['detail'].startswith('You are still signed in.')
    host.fault = None
    assert await browser.get() == (200, b'ok')


@pytest.mark.asyncio
async def test_a_host_that_can_not_say_lets_nobody_in(settings: OIDCSettings) -> None:
    host = Host()
    browser = Browser(host, settings)
    host.fault = RuntimeError('address of the engine')
    status, body = await browser.get()
    assert status == 503 and b'engine' not in body
    assert browser.reached == []


@pytest.mark.asyncio
@pytest.mark.parametrize('missing', ['host_session', 'host_person'])
async def test_a_cookie_without_a_session_of_the_host_opens_nothing(
    settings: OIDCSettings, missing: str
) -> None:
    host = Host()
    browser = Browser(host, settings)
    old = {
        'access_token': 'token-1',
        'expires_at': time.time() + 600,
        'host_session': 'secret',
        'host_person': 'usr:1',
    }
    del old[missing]
    browser.cookie = browser._cookie(old)
    await browser.get()
    assert browser.reached == ['']


@pytest.mark.asyncio
async def test_a_session_of_another_person_does_not_count(
    settings: OIDCSettings,
) -> None:
    host = Host()
    host.live['secret'] = 'usr:2'
    browser = Browser(host, settings)
    await browser.get()
    assert browser.reached == ['']


@pytest.mark.asyncio
async def test_a_device_whose_token_was_ended_elsewhere_renews_it_quietly(
    settings: OIDCSettings, monkeypatch: pytest.MonkeyPatch
) -> None:
    browser = Browser(Host(), settings, Arbora(ended='token-1'))
    asked: list[dict[str, str]] = []

    async def renew(form: dict[str, str]) -> dict[str, Any]:
        asked.append(form)
        return {'access_token': 'token-2', 'refresh_token': 'next', 'expires_in': 300}

    monkeypatch.setattr(browser.gate, '_token_request', renew)
    assert await browser.get() == (200, b'ok')
    assert browser.reached == ['Bearer token-2']
    assert [form['grant_type'] for form in asked] == ['refresh_token']


class Wire:
    """One connection as the server sees it, with a session that can end."""

    def __init__(self, kind: str) -> None:
        self.now, self.live = 0.0, True
        self.sent: list[Any] = []
        self.fault: PersonRefused | None = None
        self.open = OpenConnection(
            kind, self._incoming, self._outgoing, self._goes_on, clock=lambda: self.now
        )

    async def _incoming(self) -> dict[str, Any]:
        return {'type': 'websocket.receive', 'text': 'typed'}

    async def _outgoing(self, message: dict[str, Any]) -> None:
        self.sent.append(message)

    async def _goes_on(self) -> bool:
        if self.fault:
            raise self.fault
        return self.live


@pytest.mark.asyncio
async def test_an_open_stream_ends_and_the_work_behind_it_goes_on() -> None:
    wire = Wire('http')
    start = {'type': 'http.response.start', 'status': 200, 'headers': []}
    part = {'type': 'http.response.body', 'body': b'part', 'more_body': True}
    await wire.open.send(start)
    await wire.open.send(part)
    wire.live = False
    wire.now = LIVE_ANSWER_S
    # The application behind is not told; it runs to its end.
    for _ in range(3):
        await wire.open.send(part)
    end = {'type': 'http.response.body', 'body': b'', 'more_body': False}
    assert wire.sent == [start, part, end]


@pytest.mark.asyncio
@pytest.mark.parametrize('unreadable', [False, True])
async def test_an_open_socket_is_closed_in_both_directions(unreadable: bool) -> None:
    wire = Wire('websocket')
    await wire.open.send({'type': 'websocket.accept'})
    assert (await wire.open.receive())['text'] == 'typed'
    wire.now = LIVE_ANSWER_S
    if unreadable:
        wire.fault = PersonRefused(503, 'IDENTITY_UNAVAILABLE', 'later')
    else:
        wire.live = False
    closed = {'type': 'websocket.disconnect', 'code': SIGNED_OUT_CLOSE}
    assert await wire.open.receive() == closed
    await wire.open.send({'type': 'websocket.send', 'text': 'secret'})
    assert wire.sent[1:] == [{'type': 'websocket.close', 'code': SIGNED_OUT_CLOSE}]
