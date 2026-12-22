"""HTTP routes of the City app, mounted at ``/api/apps/city``.

``POST /invoke`` is the one gateway the arbora-city package reaches Arbora
through: it forwards allowlisted operations as the bound actor
(OVERSTORY-CITYHOST-R006) and strips credential-named keys from every reply
(R006.1). The route takes reads and writes, so it checks ``kg:write`` for a
write itself (R006.3). ``GET /status`` is the availability probe: a failed fleet read is
a stated absence, never an error.
"""

from __future__ import annotations

import logging
import time
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict

from ...host import current_grant
from .gateway import (
    CityGateway,
    CityOpNotAllowed,
    CityRefused,
    CityTimeout,
    CityUnavailable,
)

logger = logging.getLogger(__name__)

#: The largest request body the invoke route accepts (R006).
INVOKE_BODY_LIMIT = 64 * 1024


class CityInvokeIn(BaseModel):
    """One allowlisted call from the page: the operation and its params."""

    model_config = ConfigDict(extra='forbid')

    op: str
    params: dict[str, Any]


def _may_write() -> bool:
    """Whether the caller's grant holds ``kg:write``; a caller without a grant only reads."""

    grant = current_grant()
    return grant is not None and 'kg:write' in grant.scopes


def _invoke_reply(status: int, body: dict[str, Any]) -> JSONResponse:
    return JSONResponse(status_code=status, content=body)


def build_city_router(gateway: CityGateway) -> APIRouter:
    """The City routes over one gateway (shared, cached)."""

    router = APIRouter(tags=['apps:city'])

    @router.post('/invoke')
    async def invoke(request: Request) -> JSONResponse:
        """The one gateway for the package: allowlisted operations only.

        The log holds the operation, the HTTP status and the duration, never
        a param or result value (R006.1)."""

        started = time.monotonic()
        op = '-'
        status = 500
        try:
            raw = await request.body()
            if len(raw) > INVOKE_BODY_LIMIT:
                status = 413
                return _invoke_reply(status, {'refusal': 'TOO_LARGE'})
            try:
                body = CityInvokeIn.model_validate_json(raw)
            except ValueError:
                status = 422
                return _invoke_reply(status, {'refusal': 'INVALID_ARGUMENT'})
            op = body.op
            if gateway.needs_write_scope(op) and not _may_write():
                status = 403
                return _invoke_reply(status, {'refusal': 'SCOPE_REQUIRED'})
            try:
                result = await gateway.invoke_allowed(body.op, body.params)
            except CityOpNotAllowed:
                status = 403
                return _invoke_reply(status, {'refusal': 'OP_NOT_ALLOWED'})
            except CityUnavailable:
                status = 503
                return _invoke_reply(status, {'refusal': 'UNAVAILABLE'})
            except CityTimeout:
                status = 504
                return _invoke_reply(status, {'refusal': 'TIMEOUT'})
            except CityRefused as refused:
                status = 409
                return _invoke_reply(status, {'refusal': refused.code})
            status = 200
            return _invoke_reply(status, {'result': result})
        finally:
            logger.info(
                'city invoke op=%s status=%d duration_ms=%d',
                op,
                status,
                int((time.monotonic() - started) * 1000),
            )

    @router.get('/status')
    async def status() -> dict[str, Any]:
        """The availability probe: a failed read is a stated absence,
        not an error — the app is always shown, never hidden."""

        try:
            read = await gateway.fleet()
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

    return router
