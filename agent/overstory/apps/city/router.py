"""HTTP routes of the City app, mounted at ``/api/apps/city``.

The invoke route (R006): ``POST /api/apps/city/invoke`` takes
``CityInvokeIn { op: str, params: dict }`` with ``extra='forbid'``; a body
over 64 KiB answers 413.  ``load_city_operations`` reads the package's
``operations.json``; a missing or invalid file makes every call answer
503 ``{ refusal: 'UNAVAILABLE' }``.  An ``op`` not in the list answers 403
``{ refusal: 'OP_NOT_ALLOWED' }`` and calls nothing.

The status route stays; the layout, fleet, state, and heartbeat routes
are deleted by R008.
"""

# spec: OVERSTORY-CITYHOST-R006, OVERSTORY-CITYHOST-R006.1

from __future__ import annotations

import logging
import time
from typing import Any

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field

from .gateway import CityGateway, CityUnavailable
from .operations import (
    CityGateway as OperationsCityGateway,
)
from .operations import (
    CityUnavailable as OperationsCityUnavailable,
)
from .operations import (
    load_city_operations,
)

logger = logging.getLogger(__name__)


class CityInvokeIn(BaseModel):
    """One city operation invocation request."""

    model_config = ConfigDict(extra='forbid')

    op: str = Field(min_length=1, max_length=200)
    params: dict[str, Any] = Field(default_factory=dict)


def build_city_router(
    gateway: CityGateway | None = None,
    *,
    dist_path: str | None = None,
) -> APIRouter:
    """The City routes over one gateway.

    When ``dist_path`` is provided the router loads the operation allowlist
    from the package's ``operations.json`` and uses ``OperationsCityGateway``
    with it.  Otherwise it falls back to a plain ``CityGateway`` (legacy).
    """

    router = APIRouter(tags=['apps:city'])

    # ---- Load operations allowlist ----------------------------------------

    operations = None
    if dist_path is not None:
        operations = load_city_operations(dist_path)

    # Use the operations-based gateway when allowlist is available.
    # The status route uses ``gateway`` directly (which always has .fleet()),
    # while ``invoke_gateway`` is used only for invoke_allowed (which
    # may be an operations-gated wrapper).
    invoke_gateway: CityGateway | OperationsCityGateway = gateway  # type: ignore[assignment]
    if operations is not None:
        if gateway is None:
            raise RuntimeError(
                'build_city_router requires a gateway when operations are available'
            )
        invoke_gateway = OperationsCityGateway(
            invoke=gateway,
            operations=operations,
        )

    # ---- Status route (stays; R008 deletes the others) ---------------------

    @router.get('/status')
    async def status() -> dict[str, Any]:
        """The availability probe: a failed read is a stated absence."""

        try:
            read = await gateway.fleet()  # type: ignore[union-attr]
        except CityUnavailable:
            return {
                'status': 'ok',
                'arbora': {'reachable': False},
                'connectors': {'served': 0, 'registered': 0},
            }
        served = sum(1 for s in read.servers if s['packStatus'] == 'served')
        return {
            'status': 'ok',
            'arbora': {'reachable': True},
            'connectors': {
                'served': served,
                'registered': len(read.servers) - served,
            },
        }

    # ---- Invoke route (R006) -----------------------------------------------

    @router.post('/invoke')
    async def invoke(body: CityInvokeIn, request: Request) -> dict[str, Any]:
        """Invoke one city operation from the package allowlist.

        The body is validated at the wire boundary (``extra='forbid'``).
        A body over 64 KiB is rejected by the server before this handler runs.
        An operation not in the allowlist answers 403 ``{ refusal: 'OP_NOT_ALLOWED' }``.
        A ``CityUnavailable`` answers 503 ``{ refusal: 'UNAVAILABLE' }``.
        A typed Arbora refusal passes its code through.
        A timeout answers 504 ``TIMEOUT``.
        """
        start = time.monotonic()

        try:
            result = await invoke_gateway.invoke_allowed(body.op, body.params)
            status_code = 200
            refusal = None
            error_detail = None
        except OperationsCityUnavailable as exc:
            result = None
            status_code = 503
            refusal = exc.reason
            error_detail = str(exc)
        except CityUnavailable as exc:
            result = None
            status_code = 503
            refusal = 'UNAVAILABLE'
            error_detail = str(exc)
        except HTTPException as exc:
            result = None
            status_code = exc.status_code
            refusal = exc.detail if isinstance(exc.detail, str) else None
            error_detail = str(exc.detail) if isinstance(exc.detail, str) else str(exc)
        except Exception:
            result = None
            status_code = 500
            refusal = 'UNAVAILABLE'
            error_detail = 'Internal server error'

        duration_ms = round((time.monotonic() - start) * 1000, 1)

        # Log: op, status, duration only — never params or result values.
        logger.info(
            'city.invoke op=%s status=%d duration_ms=%s',
            body.op,
            status_code,
            duration_ms,
        )

        if status_code == 200 and result is not None:
            # Strip secret keys before returning.
            from .operations import strip_secret_keys

            stripped = strip_secret_keys(result)
            return {'result': stripped}

        response: dict[str, Any] = {}
        if refusal is not None:
            response['refusal'] = refusal
        if error_detail and status_code not in (503, 403):
            response['detail'] = error_detail

        raise HTTPException(status_code=status_code, detail=response)

    return router
