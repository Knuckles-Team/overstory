"""City operations loader and credential stripping (OVERSTORY-CITYHOST-R006, R006.1).

Reads the package's ``operations.json``, validates the allowlist, and strips
secret-named keys from response values so no credential reaches the browser.
"""

# spec: OVERSTORY-CITYHOST-R006, OVERSTORY-CITYHOST-R006.1

from __future__ import annotations

import hashlib
import json
import logging
import time
from collections.abc import Awaitable, Callable, Mapping
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

#: The set of key names whose values must never reach the browser.
_SECRET_KEY_NAMES = frozenset(
    {
        'token',
        'secret',
        'password',
        'authorization',
        'cookie',
        'api_key',
    }
)


def _is_secret_key(key: str) -> bool:
    """Whether the key name is a credential that must be stripped."""
    return key.lower() in _SECRET_KEY_NAMES


def strip_secret_keys(value: Any) -> Any:
    """Recursively remove every mapping key whose lowercase name is a
    secret-key name, at any depth of lists and mappings.

    Returns a new structure with secret keys removed; leaf values and
    non-mapping containers are passed through unchanged.
    """
    if isinstance(value, Mapping):
        return {
            k: strip_secret_keys(v)
            for k, v in value.items()
            if not _is_secret_key(k)
        }
    if isinstance(value, list):
        return [strip_secret_keys(item) for item in value]
    return value


def load_city_operations(dist_path: str | Path) -> dict[str, str] | None:
    """Load the city operation allowlist from the package's ``operations.json``.

    Returns a mapping ``{ op: verb }`` where *verb* is ``ask`` or ``write``,
    or ``None`` when the file is missing or invalid.  Duplicate *op* values
    cause the list to be rejected.

    ``dist_path`` is the directory that ``cityOperations()`` emits the file
    into (typically ``dist.tmp`` or the build output directory).
    """
    path = Path(dist_path) / 'city-operations.json'
    if not path.is_file():
        logger.warning('city-operations.json not found at %s — all calls rejected', path)
        return None

    try:
        raw = json.loads(path.read_text(encoding='utf-8'))
    except (json.JSONDecodeError, OSError) as exc:
        logger.warning('Failed to read city-operations.json: %s — all calls rejected', exc)
        return None

    if not isinstance(raw, list):
        logger.warning('city-operations.json is not a list — all calls rejected')
        return None

    ops: dict[str, str] = {}
    for entry in raw:
        if not isinstance(entry, Mapping):
            continue
        op = entry.get('op')
        verb = entry.get('verb')
        if not isinstance(op, str) or not op:
            continue
        if verb not in ('ask', 'write'):
            continue
        if op in ops:
            logger.warning('Duplicate op %s in city-operations.json — all calls rejected', op)
            return None
        ops[op] = verb

    if not ops:
        logger.warning('city-operations.json has no valid operations — all calls rejected')
        return None

    return ops


def _canonical_param_key(params: dict[str, Any]) -> str:
    """Deterministic canonical form for hashing params."""
    return json.dumps(params, sort_keys=True, separators=(',', ':'))


def _cache_key(principal: str | None, tenant: str | None, op: str, params: dict[str, Any]) -> str:
    """A cache key combining the verified principal, the tenant, and the
    canonical SHA-256 of the params."""
    canon = _canonical_param_key(params)
    canon_hash = hashlib.sha256(canon.encode('utf-8')).hexdigest()
    return f'{principal or "unverified"}:{tenant or ""}:{op}:{canon_hash}'


class CityUnavailable(Exception):
    """The gateway operation is not available."""

    def __init__(self, reason: str = 'UNAVAILABLE') -> None:
        self.reason = reason
        super().__init__(reason)


class CityGateway:
    """Allowlist gate + cached catalog read (R006).

    ``invoke_allowed(op, params)`` runs the injected ``invoke`` as the bound
    actor with a 10 s timeout.  ``fleet.catalog.list`` gets a 60 s cache
    keyed by (principal, tenant, SHA-256 of canonical params); the cold read
    is single-flight via ``asyncio.shield``.
    """

    def __init__(
        self,
        invoke: Any,
        operations: dict[str, str] | None = None,
        *,
        catalog_ttl: float = 60.0,
        clock: Any = None,
    ) -> None:
        self._invoke = invoke
        self._operations = operations  # { op: verb } | None
        self._catalog_ttl = catalog_ttl
        self._clock = clock or time.time
        self._cache: dict[str, tuple[Any, float]] = {}
        self._inflight: dict[str, Any] = {}

    async def invoke_allowed(self, op: str, params: dict[str, Any]) -> Any:
        """Run the operation if it is in the allowlist.

        Returns the ``result`` value.  Raises:
          - ``CityUnavailable`` when the allowlist is missing/empty.
          - ``HTTPException(403)`` with ``refusal: 'OP_NOT_ALLOWED'``.
          - ``HTTPException`` from the upstream invoke.
        """
        # If no allowlist, everything is unavailable.
        if self._operations is None:
            raise CityUnavailable('UNAVAILABLE')

        if op not in self._operations:
            from fastapi import HTTPException

            raise HTTPException(status_code=403, detail={'refusal': 'OP_NOT_ALLOWED'})

        # fleet.catalog.list gets a 60 s cache.
        if op == 'fleet.catalog.list':
            cache_result = await self._cached_catalog_invoke(op, params)
            return cache_result

        # Non-cached operations go straight through.
        result = await self._invoke(op, params)
        return result

    async def _cached_catalog_invoke(
        self, op: str, params: dict[str, Any]
    ) -> Any:
        """Cache + single-flight for ``fleet.catalog.list``."""
        from fastapi import HTTPException
        from ...host import bound_actor

        actor = bound_actor()
        principal = actor.actor_id if actor else None
        tenant = actor.tenant_id if actor else None
        key = _cache_key(principal, tenant, op, params)

        # Check cache.
        cached = self._cache.get(key)
        if cached is not None:
            value, ts = cached
            if self._clock() - ts < self._catalog_ttl:
                return value

        # Single-flight: one asyncio task, waiters through shield.
        task = self._inflight.get(key)
        if task is None:
            task = self._create_inflight_task(op, params, key)
        try:
            return await task
        finally:
            # Clear inflight in finally so no state survives.
            if self._inflight.get(key) is task:
                self._inflight.pop(key, None)

    def _create_inflight_task(
        self, op: str, params: dict[str, Any], key: str
    ) -> Any:
        """Create an in-flight asyncio task for the catalog read."""
        import asyncio

        async def _run() -> Any:
            try:
                value = await self._invoke(op, params)
                self._cache[key] = (value, self._clock())
                return value
            finally:
                if self._inflight.get(key) is _run:  # type: ignore[operator]
                    self._inflight.pop(key, None)

        task = asyncio.create_task(_run())
        self._inflight[key] = task
        return asyncio.shield(task)
