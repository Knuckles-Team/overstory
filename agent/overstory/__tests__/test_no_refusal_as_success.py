"""No route answers 200 with a refusal or an error inside.

OVERSTORY-IDENTITY-R015. The host is built without one workspace helper and every
call to arbora is refused: the state in which a route is most tempted to answer
"fine" while nothing happened.
"""

from __future__ import annotations

import json
import re
from typing import Any

import httpx
import pytest
from overstory.__tests__.test_chat_resource_routes import (
    _authenticated,
    _configure_verifier,
    _routes_by_path,
)
from starlette.testclient import TestClient

_REFUSAL = {
    'ok': False,
    'error': {
        'code': 'UNAVAILABLE',
        'source': 'arbora',
        'message': 'Request refused',
        'retryable': False,
    },
}
_WRITES = ('GET', 'POST', 'PUT', 'PATCH', 'DELETE')


async def _refuse(_client: Any, request: httpx.Request, **_kwargs: Any):
    return httpx.Response(503, json=_REFUSAL, request=request)


def _faults(body: Any) -> bool:
    if not isinstance(body, dict):
        return False
    return (
        body.get('ok') is False
        or body.get('success') is False
        or body.get('status') in ('error', 'failed')
        or bool(body.get('error'))
    )


@pytest.fixture
def app(monkeypatch, tmp_path):
    from overstory import api_extensions
    from overstory.host import config
    from overstory.server import create_agent_web_app
    from pydantic_ai import Agent
    from pydantic_ai.models.test import TestModel

    _configure_verifier(monkeypatch)
    monkeypatch.setattr(config, 'auth_jwt_audience', 'overstory-test', raising=False)
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(httpx.AsyncClient, 'send', _refuse)
    built = create_agent_web_app(Agent(TestModel()), {}, html_source=None)
    api_extensions.set_workspace_helpers({})
    return built


def test_no_route_answers_200_with_a_refusal_inside(app):
    routes = _routes_by_path(app)
    client = TestClient(_authenticated(app), raise_server_exceptions=False)
    asked, wrong = 0, []
    for path, methods in sorted(routes.items()):
        url = re.sub(r'\{[^}]+\}', 'sample', path)
        for method in sorted(set(methods) & set(_WRITES)):
            body: dict[str, str] | None = (
                {} if method in ('POST', 'PUT', 'PATCH') else None
            )
            reply = client.request(method, url, json=body)
            asked += 1
            if reply.status_code != 200:
                continue
            if 'json' not in reply.headers.get('content-type', ''):
                continue
            if _faults(json.loads(reply.content)):
                wrong.append(f'{method} {path}: {reply.text[:200]}')
    assert asked > 150, asked
    assert not wrong, '\n'.join(wrong)
