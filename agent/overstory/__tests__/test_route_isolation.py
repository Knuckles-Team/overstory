"""Cross-origin isolation applies to the isolated routes only (OVERSTORY-CITYHOST-R007)."""

import asyncio
import json
import re
from pathlib import Path

import pytest
from overstory.server import (
    SecurityHeadersMiddleware,
    _load_spa_route_manifest,
    _parse_spa_route_manifest,
)

_ROUTES = ['/chat', '/atlas', '/apps/city']
_WORKER = '/assets/city.worker-AbC_123.js'


def _serve(path: str, *, content_type: bytes, isolated: tuple[str, ...]) -> dict:
    async def app(_scope, _receive, send) -> None:
        await send(
            {
                'type': 'http.response.start',
                'status': 200,
                'headers': [(b'content-type', content_type)],
            }
        )
        await send({'type': 'http.response.body', 'body': b'<html></html>'})

    messages: list[dict] = []

    async def receive() -> dict:
        return {'type': 'http.disconnect'}

    async def send(message: dict) -> None:
        messages.append(message)

    asyncio.run(
        SecurityHeadersMiddleware(app, isolated_route_patterns=isolated)(
            {'type': 'http', 'path': path}, receive, send
        )
    )
    return dict(messages[0]['headers'])


# spec: OVERSTORY-CITYHOST-R007.2
def test_only_isolated_routes_get_coop_and_coep() -> None:
    isolated = ('/apps/city',)
    city = _serve('/apps/city', content_type=b'text/html', isolated=isolated)
    assert city[b'cross-origin-opener-policy'] == b'same-origin'
    assert city[b'cross-origin-embedder-policy'] == b'require-corp'
    for path in ('/chat', '/atlas'):
        other = _serve(path, content_type=b'text/html', isolated=isolated)
        assert b'cross-origin-opener-policy' not in other
        assert b'cross-origin-embedder-policy' not in other

    worker = _serve(_WORKER, content_type=b'text/javascript', isolated=isolated)
    assert worker[b'cross-origin-embedder-policy'] == b'require-corp'
    assert worker[b'cross-origin-resource-policy'] == b'same-origin'
    entry = _serve(
        '/assets/index-AbC.js', content_type=b'text/javascript', isolated=isolated
    )
    assert entry[b'cross-origin-resource-policy'] == b'same-origin'
    assert b'cross-origin-embedder-policy' not in entry
    kit = _serve(
        '/city-kit/catalog.json', content_type=b'application/json', isolated=isolated
    )
    assert kit[b'cross-origin-resource-policy'] == b'same-origin'

    # A refused manifest isolates no route.
    unisolated = _serve('/apps/city', content_type=b'text/html', isolated=())
    assert b'cross-origin-opener-policy' not in unisolated
    assert b'cross-origin-embedder-policy' not in unisolated


# spec: OVERSTORY-CITYHOST-R007.1
def test_manifest_with_an_isolated_path_outside_routes_is_refused(
    tmp_path: Path,
) -> None:
    good = {'schema_version': 2, 'routes': _ROUTES, 'isolated_routes': ['/apps/city']}
    manifest = _parse_spa_route_manifest(good)
    assert manifest is not None
    assert manifest.isolated_routes == ('/apps/city',)
    for bad in (
        {**good, 'isolated_routes': ['/elsewhere']},
        {**good, 'isolated_routes': 'x'},
        {'schema_version': 1, 'routes': _ROUTES},
    ):
        assert _parse_spa_route_manifest(bad) is None

    (tmp_path / 'spa-routes.json').write_text(
        json.dumps({**good, 'isolated_routes': ['/elsewhere']}), encoding='utf-8'
    )
    refused = _load_spa_route_manifest(tmp_path)
    assert refused.routes == ()
    assert refused.isolated_routes == ()


@pytest.mark.parametrize('path', ['/assets/city.worker-.js', '/assets/a/b.worker-x.js'])
def test_only_module_worker_scripts_carry_the_embedder_policy(path: str) -> None:
    headers = _serve(path, content_type=b'text/javascript', isolated=('/apps/city',))
    assert b'cross-origin-embedder-policy' not in headers


def _declared_pages() -> set[str]:
    """Every page path the application declares, its route parameters filled in."""

    source = Path(__file__).resolve().parents[3] / 'src'
    declarations = [
        source / 'lib' / 'nav-registry.ts',
        *source.glob('apps/*/routes.ts'),
    ]
    paths = {
        path
        for file in declarations
        for path in re.findall(
            r"""\bpath: ['"](/[^'"]*)['"]""", file.read_text(encoding='utf-8')
        )
    }
    return {re.sub(r':\w+', 'value', path) for path in paths}


# spec: OVERSTORY-CITYHOST-R007.5
def test_only_the_isolated_page_and_workers_may_compile_webassembly() -> None:
    def script_policy(path: str, content_type: bytes) -> bytes:
        headers = _serve(path, content_type=content_type, isolated=('/apps/city',))
        policy = headers[b'content-security-policy']
        assert b"'unsafe-eval'" not in policy
        return next(d for d in policy.split(b'; ') if d.startswith(b'script-src '))

    allowed = b"script-src 'self' 'wasm-unsafe-eval'"
    assert script_policy('/apps/city', b'text/html') == allowed
    assert script_policy(_WORKER, b'text/javascript') == allowed
    pages = _declared_pages()
    assert '/apps/city' in pages and len(pages) > 50
    others = pages - {'/apps/city'} | {'/apps/city/more', '/apps/citywide', '/missing'}
    for path, content_type in (
        *((page, b'text/html') for page in sorted(others)),
        ('/assets/index-AbC.js', b'text/javascript'),
        ('/city-kit/upstream/upstream.lock.json', b'application/json'),
    ):
        assert script_policy(path, content_type) == b"script-src 'self'"
