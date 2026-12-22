"""Direct HTTP status contract for React Router pages and the custom 404."""

import re
from pathlib import Path

import pytest
from _overstory_shared_fixtures import authenticated_asgi_app
from fastapi import FastAPI
from fastapi.testclient import TestClient
from overstory.server import (
    SPAStaticFiles,
    _load_spa_route_manifest,
    create_agent_web_app,
)
from pydantic_ai import Agent
from pydantic_ai.models.test import TestModel
from starlette.routing import Mount

_REPOSITORY_ROOT = Path(__file__).parents[3]
_SPA_SHELL_MARKER = '<div id="root"></div>'
_ROUTES = _load_spa_route_manifest(_REPOSITORY_ROOT / 'public').routes
_PAGES = [route for route in _ROUTES if '*' not in route]


def _client() -> TestClient:
    app = FastAPI()

    @app.get('/api/ping')
    async def api_ping() -> dict[str, bool]:
        return {'ok': True}

    app.mount(
        '/',
        SPAStaticFiles(
            directory=str(_REPOSITORY_ROOT),
            html=True,
            route_patterns=_ROUTES,
        ),
        name='dashboard',
    )
    return TestClient(app)


def test_known_public_and_private_routes_serve_spa_with_200() -> None:
    with _client() as client:
        for path in ('/privacy', '/graph', '/object/demo-id', '/object/demo.id'):
            response = client.get(path)
            assert response.status_code == 200
            assert _SPA_SHELL_MARKER in response.text


def test_unknown_browser_route_serves_spa_body_with_404() -> None:
    with _client() as client:
        response = client.get('/no-such-page')

    assert response.status_code == 404
    assert _SPA_SHELL_MARKER in response.text


def test_missing_asset_and_api_prefix_do_not_use_spa_fallback() -> None:
    with _client() as client:
        missing_asset = client.get('/missing-app.js')
        known_api = client.get('/api/ping')
        missing_api = client.get('/api/no-such-endpoint')

    assert missing_asset.status_code == 404
    assert _SPA_SHELL_MARKER not in missing_asset.text
    assert known_api.status_code == 200
    assert known_api.json() == {'ok': True}
    assert missing_api.status_code == 404
    assert _SPA_SHELL_MARKER not in missing_api.text


# spec: OVERSTORY-CITYHOST-R007.3
def test_a_declared_page_below_an_api_prefix_opens_directly() -> None:
    with _client() as client:
        page = client.get('/chat')
        missing_api = client.get('/chat/no-such-endpoint')

    assert page.status_code == 200
    assert _SPA_SHELL_MARKER in page.text
    assert missing_api.status_code == 404
    assert _SPA_SHELL_MARKER not in missing_api.text


def test_head_preserves_status_without_a_response_body() -> None:
    with _client() as client:
        known = client.head('/privacy')
        unknown = client.head('/no-such-page')

    assert known.status_code == 200
    assert unknown.status_code == 404
    assert known.content == b''
    assert unknown.content == b''


@pytest.fixture
def server(served_identity_config: object) -> TestClient:
    """The real server with every API route it owns, and the shell behind them."""
    app = create_agent_web_app(Agent(TestModel()), workspace_helpers={})
    shell = SPAStaticFiles(
        directory=str(_REPOSITORY_ROOT), html=True, route_patterns=_ROUTES
    )
    app.router.routes[:] = [
        route
        for route in app.router.routes
        if not (isinstance(route, Mount) and route.name == 'dashboard')
    ] + [Mount('/', app=shell, name='dashboard')]
    return TestClient(authenticated_asgi_app(app))


# spec: OVERSTORY-CITYHOST-R007.3
@pytest.mark.parametrize('route', _PAGES)
def test_every_declared_page_opens_and_reloads_by_its_address(
    server: TestClient, route: str
) -> None:
    path = re.sub(r':[^/]+', 'demo', route)
    navigation = {'Accept': 'text/html,*/*;q=0.8', 'Sec-Fetch-Mode': 'navigate'}
    for extra in ({}, {'Cache-Control': 'max-age=0'}):
        page = server.get(path, headers={**navigation, **extra}, follow_redirects=False)
        assert page.status_code == 200, f'{path}: {page.status_code} {page.text[:120]}'
        assert _SPA_SHELL_MARKER in page.text
