"""The city invoke gateway (OVERSTORY-CITYHOST-R006, R006.1)."""

from __future__ import annotations

import asyncio
import json
import logging
from pathlib import Path
from typing import Any

import httpx
import overstory.apps.city.gateway as gw
import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from overstory import host
from overstory.apps import AppBackend, build_apps_router
from overstory.apps.city import CityGateway, build_city_router
from overstory.apps.city.operations import (
    CityOperation,
    load_city_operations,
    strip_secret_keys,
)
from overstory.auth_policy import (
    AnonymousReadPolicy,
    exported_anonymous_read_routes,
)
from overstory.server import WebUIAuthorizationMiddleware

OPS = (
    CityOperation('fleet.catalog.list', 'ask'),
    CityOperation('fleet.status', 'ask'),
    CityOperation('fleet.city.edit_layer.put', 'write'),
    CityOperation('agents.plan_run', 'write'),
    CityOperation('fleet.city.presence.heartbeat', 'write', plan=False),
)


class Recorder:
    def __init__(self, answer: Any = None, error: Exception | None = None) -> None:
        self.calls: list[tuple[str, dict[str, Any]]] = []
        self.answer = {'ok': True} if answer is None else answer
        self.error = error
        self.delay = 0.0

    async def __call__(self, op: str, params: dict[str, Any]) -> Any:
        self.calls.append((op, params))
        if self.delay:
            await asyncio.sleep(self.delay)
        if self.error is not None:
            raise self.error
        return self.answer


class _Granted:
    """Binds the caller's grant, as the identity boundary of the host does."""

    def __init__(self, app: Any, scopes: tuple[str, ...] | None) -> None:
        self.app, self.scopes = app, scopes

    async def __call__(self, scope: Any, receive: Any, send: Any) -> None:
        grant = None
        if self.scopes is not None:
            actor = host.ActorContext(actor_id='me', tenant_id='t', authenticated=True)
            grant = host.RequestGrant(actor, 't', frozenset(self.scopes))
        with host.use_grant(grant):
            await self.app(scope, receive, send)


def _client(
    fake: Any,
    operations: tuple[CityOperation, ...] | None = OPS,
    scopes: tuple[str, ...] | None = ('kg:read', 'kg:write'),
    policy: AnonymousReadPolicy | None = None,
    **kw: Any,
) -> TestClient:
    gateway = CityGateway(invoke=fake, operations=operations, **kw)
    app = FastAPI()
    app.include_router(
        build_apps_router(
            [
                AppBackend(
                    app_id='city',
                    router=build_city_router(gateway),
                    available=lambda: True,
                    unavailable_reason='',
                )
            ]
        )
    )
    app.add_middleware(WebUIAuthorizationMiddleware, anonymous_policy=policy)
    app.add_middleware(_Granted, scopes=scopes)
    return TestClient(app)


def _post(client: TestClient, op: str, params: dict[str, Any] | None = None):
    return client.post('/api/apps/city/invoke', json={'op': op, 'params': params or {}})


# spec: OVERSTORY-CITYHOST-R006
def test_invoke_allowlists_maps_refusals_and_caches_the_catalog() -> None:
    fake = Recorder()
    client = _client(fake)

    unlisted = _post(client, 'fleet.admin.destroy')
    assert unlisted.status_code == 403
    assert unlisted.json() == {'refusal': 'OP_NOT_ALLOWED'}
    assert fake.calls == []

    assert _post(client, 'fleet.status').json() == {'result': {'ok': True}}
    assert _post(client, 'fleet.status').json() == {'result': {'ok': True}}
    assert len(fake.calls) == 2  # no other operation is cached

    assert _post(client, 'fleet.catalog.list', {'a': 1}).status_code == 200
    assert _post(client, 'fleet.catalog.list', {'a': 1}).status_code == 200
    assert _post(client, 'fleet.catalog.list', {'a': 2}).status_code == 200
    assert [c[0] for c in fake.calls].count('fleet.catalog.list') == 2

    assert (
        client.post(
            '/api/apps/city/invoke', json={'op': 'x', 'params': {}, 'z': 1}
        ).status_code
        == 422
    )
    big = client.post(
        '/api/apps/city/invoke',
        json={'op': 'fleet.status', 'params': {'p': 'x' * 70000}},
    )
    assert big.status_code == 413

    refused = _client(
        Recorder(error=HTTPException(status_code=409, detail='STALE_REVISION'))
    )
    reply = _post(refused, 'fleet.status')
    assert (reply.status_code, reply.json()) == (409, {'refusal': 'STALE_REVISION'})

    down = _client(Recorder(error=HTTPException(status_code=503, detail='x')))
    assert (
        _post(down, 'fleet.status').status_code,
        _post(down, 'fleet.status').json(),
    ) == (
        503,
        {'refusal': 'UNAVAILABLE'},
    )

    slow = Recorder()
    slow.delay = 1.0
    timed = _client(slow, invoke_timeout_s=0.05)
    reply = _post(timed, 'fleet.status')
    assert (reply.status_code, reply.json()) == (504, {'refusal': 'TIMEOUT'})


# spec: OVERSTORY-CITYHOST-R006
def test_a_missing_operations_file_refuses_every_call(tmp_path: Path) -> None:
    assert load_city_operations(tmp_path) is None
    fake = Recorder()
    client = _client(fake, operations=None)
    for op in ('fleet.status', 'fleet.catalog.list', 'anything'):
        reply = _post(client, op)
        assert (reply.status_code, reply.json()) == (503, {'refusal': 'UNAVAILABLE'})
    assert fake.calls == []


# spec: OVERSTORY-CITYHOST-R006
@pytest.mark.parametrize(
    'payload',
    [
        {'op': 'a', 'verb': 'ask'},
        [{'op': 'a', 'verb': 'ask'}, {'op': 'a', 'verb': 'write'}],
        [{'op': 'a', 'verb': 'delete'}],
        [{'op': 'a', 'verb': 'ask', 'extra': 1}],
        [{'op': '', 'verb': 'ask'}],
        [{'op': 'a', 'verb': 'ask', 'plan': False}],
        [{'op': 'a', 'verb': 'write', 'plan': 'no'}],
    ],
)
def test_an_invalid_operations_file_is_refused_as_a_whole(
    tmp_path: Path, payload: Any
) -> None:
    (tmp_path / 'city-operations.json').write_text(
        json.dumps(payload), encoding='utf-8'
    )
    assert load_city_operations(tmp_path) is None


# spec: OVERSTORY-CITYHOST-R006
def test_a_valid_operations_file_loads(tmp_path: Path) -> None:
    (tmp_path / 'city-operations.json').write_text(
        json.dumps(
            [
                {'op': 'fleet.status', 'verb': 'ask'},
                {'op': 'beat', 'verb': 'write', 'plan': False},
            ]
        ),
        encoding='utf-8',
    )
    assert load_city_operations(tmp_path) == (
        CityOperation('fleet.status', 'ask'),
        CityOperation('beat', 'write', plan=False),
    )


# spec: OVERSTORY-CITYHOST-R006
def test_two_principals_never_share_a_cached_catalog_and_cold_reads_are_single_flight(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class Actor:
        def __init__(self, name: str) -> None:
            self.actor_id = name
            self.tenant_id = 't'

    calls: list[str] = []
    gate = asyncio.Event()

    async def invoke(op: str, params: dict[str, Any]) -> Any:
        calls.append(op)
        await gate.wait()
        return {'n': len(calls)}

    gateway = CityGateway(invoke=invoke, operations=OPS)
    current: dict[str, Actor] = {'actor': Actor('alice')}
    monkeypatch.setattr(gw, 'bound_actor', lambda: current['actor'])

    async def scenario() -> None:
        readers = [
            asyncio.create_task(gateway.invoke_allowed('fleet.catalog.list', {}))
            for _ in range(5)
        ]
        await asyncio.sleep(0.05)
        readers[0].cancel()  # a cancelled first caller must not cancel the read
        gate.set()
        results = await asyncio.gather(*readers, return_exceptions=True)
        assert isinstance(results[0], asyncio.CancelledError)
        assert all(r == {'n': 1} for r in results[1:])
        assert calls == ['fleet.catalog.list']
        current['actor'] = Actor('bob')
        await gateway.invoke_allowed('fleet.catalog.list', {})
        assert len(calls) == 2

    asyncio.run(scenario())


# spec: OVERSTORY-CITYHOST-R006.1
def test_secret_named_keys_are_stripped_at_every_depth_and_never_logged(
    caplog: pytest.LogCaptureFixture,
) -> None:
    result = {
        'Token': 't',
        'keep': {'password': 'p', 'ok': [{'Api_Key': 'k', 'name': 'n'}, 'plain']},
        'list': [{'cookie': 'c', 'Authorization': 'a', 'secret': 's', 'x': 1}],
    }
    assert strip_secret_keys(result) == {
        'keep': {'ok': [{'name': 'n'}, 'plain']},
        'list': [{'x': 1}],
    }

    client = _client(Recorder(answer=result))
    with caplog.at_level(logging.INFO):
        reply = _post(client, 'fleet.status', {'param_value': 'PARAM-MARKER'})
    text = json.dumps(reply.json())
    for name in ('token', 'secret', 'password', 'authorization', 'cookie', 'api_key'):
        assert name not in text.lower()
    logged = ' '.join(record.getMessage() for record in caplog.records)
    assert 'op=fleet.status' in logged
    assert 'status=200' in logged
    assert 'duration_ms=' in logged
    assert 'PARAM-MARKER' not in logged
    assert '"keep"' not in logged and 'plain' not in logged


# spec: OVERSTORY-CITYHOST-R006.2
def test_a_write_previews_its_plan_and_the_confirm_runs_it(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    plan = 'arbora_plan:' + 'a' * 48
    sent: list[tuple[dict[str, Any], str | None, str | None]] = []
    planned: list[dict[str, Any]] = []

    def arbora(request: httpx.Request) -> httpx.Response:
        """Arbora's own rules: a key on each write, the plan in a header and
        bound to its params. An operation that asks for no confirmation runs at
        once, and refuses any plan reference."""
        op = request.url.path.rsplit('/', 1)[-1]
        gated = op == 'fleet.city.edit_layer.put'
        if request.method == 'GET':
            spec = {'id': op, 'effect': 'write', 'confirm': 'plan' if gated else 'none'}
            return httpx.Response(200, json=spec)
        key = request.headers.get('idempotency-key')
        ref = request.headers.get('arbora-plan-ref')
        body = json.loads(request.content)
        sent.append((body, key, ref))
        meta = {'registry_digest': 'test', 'api_version': 'v1'}
        if gated and key and not ref:
            planned.append(body)
        if key and ((ref == plan and body in planned) if gated else not ref):
            stored = {'value': {'version': 1, 'actor': 'me'}}
            return httpx.Response(
                200, json={'ok': True, 'result': stored, 'meta': meta}
            )
        code, details = 'INVALID_ARGUMENT', {}
        if key:
            code = 'PLAN_EXPIRED' if ref else 'CONFIRMATION_REQUIRED'
            if ref and (not gated or ref == plan):
                code = 'PLAN_MISMATCH'
            details = {} if ref else {'plan_ref': plan, 'op': 'x', 'effect': 'write'}
        error = {'code': code, 'details': details}
        return httpx.Response(428, json={'ok': False, 'error': error, 'meta': meta})

    real_client = httpx.AsyncClient
    monkeypatch.setattr(
        host.httpx,
        'AsyncClient',
        lambda **kw: real_client(**{**kw, 'transport': httpx.MockTransport(arbora)}),
    )
    client = _client(host.served, describe=host.operation_spec)
    put, params = 'fleet.city.edit_layer.put', {'edits': [{'cell': 'c'}]}

    preview = _post(client, put, params)
    assert preview.json() == {
        'result': {'status': 'preview', 'plan_ref': plan, 'summary': put}
    }
    confirm = {**params, 'plan_ref': plan, 'execute': True}
    for _ in range(2):
        assert _post(client, put, confirm).json() == {
            'result': {'status': 'done', 'value': {'version': 1, 'actor': 'me'}}
        }
    # The plan controls never travel as params, and a repeated confirm is one write.
    assert [body for body, _, _ in sent] == [params] * 3
    assert [ref for _, _, ref in sent] == [None, plan, plan]
    assert sent[1][1] == sent[2][1] != sent[0][1]

    expired = _post(client, put, {**confirm, 'plan_ref': 'arbora_plan:gone'})
    assert (expired.status_code, expired.json()) == (409, {'refusal': 'PLAN_EXPIRED'})
    malformed = _post(client, put, {**confirm, 'plan_ref': 7})
    assert malformed.json() == {'refusal': 'INVALID_ARGUMENT'}
    other = _post(client, put, {**confirm, 'edits': []})
    assert (other.status_code, other.json()) == (409, {'refusal': 'PLAN_MISMATCH'})
    assert len(sent) == 5

    # Arbora would run this one at once, so without a preview it is never sent.
    # An invented plan reference changes nothing.
    invented = {'goal': 'g', 'plan_ref': plan, 'execute': True}
    for body in ({'goal': 'g'}, {'goal': 'g', 'require_plan': True}, invented):
        ungated = _post(client, 'agents.plan_run', body)
        assert (ungated.status_code, ungated.json()) == (
            409,
            {'refusal': 'PREVIEW_UNAVAILABLE'},
        )
    # `execute` without a plan is only for a write the list names as having none.
    for op in (put, 'agents.plan_run'):
        blind = _post(client, op, {**params, 'execute': True})
        assert blind.json() == {'refusal': 'CONFIRMATION_REQUIRED'}
    assert len(sent) == 5
    beat = _post(client, 'fleet.city.presence.heartbeat', {'x': 1, 'execute': True})
    assert beat.json() == {'result': {'version': 1, 'actor': 'me'}}
    assert sent[5][0] == {'x': 1}


# spec: OVERSTORY-CITYHOST-R006.2
def test_an_unreadable_operation_spec_sends_no_write() -> None:
    put = 'fleet.city.edit_layer.put'

    async def down(op: str) -> Any:
        raise HTTPException(status_code=503, detail='arbora_unreachable')

    for describe, status in ((None, 409), (down, 503)):
        fake = Recorder()
        client = _client(fake, describe=describe)
        for controls in ({}, {'plan_ref': 'arbora_plan:x', 'execute': True}):
            reply = _post(client, put, {'edits': [], **controls})
            assert reply.status_code == status
        assert fake.calls == []


# spec: OVERSTORY-CITYHOST-R006.3
@pytest.mark.parametrize('scopes', [('kg:read',), None])
def test_a_read_needs_no_write_scope_and_a_write_is_refused_without_it(
    scopes: tuple[str, ...] | None,
) -> None:
    """A signed-in reader, and the anonymous caller of a no-auth host."""
    fake = Recorder()
    anonymous = AnonymousReadPolicy(exported_anonymous_read_routes())
    client = _client(fake, scopes=scopes, policy=None if scopes else anonymous)

    assert _post(client, 'fleet.status').json() == {'result': {'ok': True}}
    assert len(fake.calls) == 1
    # The package's list on the server decides, so nothing the caller sends does.
    for op in (
        'fleet.city.edit_layer.put',
        'fleet.city.presence.heartbeat',
        'unknown.operation',
    ):
        refused = _post(client, op, {'execute': True, 'verb': 'ask'})
        assert (refused.status_code, refused.json()) == (
            403,
            {'refusal': 'SCOPE_REQUIRED'},
        )
    # A page of another site cannot use the caller's session, not even to read.
    foreign = client.post(
        '/api/apps/city/invoke',
        json={'op': 'fleet.status', 'params': {}},
        headers={'Origin': 'https://elsewhere.example'},
    )
    assert foreign.status_code == 403
    assert len(fake.calls) == 1


# spec: OVERSTORY-CITYHOST-R006.3
def test_a_signed_in_caller_without_a_read_scope_reaches_nothing() -> None:
    fake = Recorder()
    assert _post(_client(fake, scopes=()), 'fleet.status').status_code == 403
    assert fake.calls == []
