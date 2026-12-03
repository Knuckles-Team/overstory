"""HTTP routes of the City app, mounted at ``/api/apps/city``.

Reads are GETs under the host's ordinary scope, origin and role
enforcement. The only data the browser sees is the normalized fleet
catalog — server names, served tool counts, representative tool names and
pack status; never a credential or an identity (OVERSTORY-CITY-R003/R017).
An absent or unreachable fleet read is a 503 with a stated reason (the
city degrades to its bundled snapshot); a typed Arbora refusal passes its
code through.

The layout routes (R032): ``GET /layout`` serves the stored override
document (30 s cache); ``PUT /layout`` validates the browser's camelCase
document against the strict Pydantic shape (the wire twin of the browser's
Zod schema) and persists it through the served layout write. An absent or
refused layout read is the stated 503 — the viewer boots the derived
layout; a typed Arbora refusal passes its code through.
"""

from __future__ import annotations

import logging
import time
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, model_validator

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

#: The quarter-turn rotations the layout document accepts (R032); the
#: browser's Zod twin (src/apps/city/schemas.ts) carries the same bounds.
Rotation = Literal[0, 90, 180, 270]
Archetype = Literal['gateway', 'datahall', 'workshop', 'storehouse', 'studio', 'docks']


class LayoutMove(BaseModel):
    """One building move in the stored document (the browser's camelCase)."""

    buildingId: str = Field(min_length=1, max_length=200)
    plot: int = Field(ge=0, le=1023)
    rotation: Rotation


class LayoutRoad(BaseModel):
    """One road override; a drawn road names both of its endpoints."""

    kind: Literal['add', 'remove']
    segmentId: str = Field(min_length=1, max_length=200)
    from_: str | None = Field(default=None, alias='from', max_length=200)
    to: str | None = Field(default=None, max_length=200)

    @model_validator(mode='after')
    def _endpoints(self) -> LayoutRoad:
        if self.kind == 'add' and (not self.from_ or not self.to):
            raise ValueError('a drawn road needs both endpoints')
        return self


class LayoutStyle(BaseModel):
    """One district style override: the domain's saved archetype."""

    domain: str = Field(min_length=1, max_length=50)
    archetype: Archetype


class LayoutDocIn(BaseModel):
    """The stored layout override document, validated at the wire boundary.

    The final-state delta over the derived layout (R032): building moves
    and rotations, road segments added or removed, district styles — the
    same bounds the browser enforces before it sends anything."""

    version: Literal[1]
    moves: list[LayoutMove] = Field(default_factory=list, max_length=200)
    roads: list[LayoutRoad] = Field(default_factory=list, max_length=400)
    styles: list[LayoutStyle] = Field(default_factory=list, max_length=20)


def _doc_to_dict(doc: LayoutDocIn) -> dict[str, Any]:
    """The validated document as the browser's camelCase dict (the gateway
    converts it to the snake_case wire shape for the served write)."""

    roads: list[dict[str, Any]] = []
    for r in doc.roads:
        entry: dict[str, Any] = {'kind': r.kind, 'segmentId': r.segmentId}
        if r.from_ is not None:
            entry['from'] = r.from_
        if r.to is not None:
            entry['to'] = r.to
        roads.append(entry)
    return {
        'version': doc.version,
        'moves': [m.model_dump() for m in doc.moves],
        'roads': roads,
        'styles': [s.model_dump() for s in doc.styles],
    }


class HeartbeatIn(BaseModel):
    """One avatar heartbeat (OVERSTORY-CITY-R047): exactly Arbora's fields.

    ``expected_revision`` fences the write against the snapshot revision the
    viewer last read; ``x``, ``y`` and ``heading`` are the move. There is no
    subject field: Arbora binds the verified caller, and the closed model
    refuses anything else.
    """

    model_config = ConfigDict(extra='forbid', populate_by_name=True)

    expectedRevision: int = Field(ge=0)
    x: float = Field(ge=-200, le=200)
    y: float = Field(ge=-200, le=200)
    heading: float = Field(ge=0, le=6.2832)  # 0..2pi radians


class CityInvokeIn(BaseModel):
    """One allowlisted call from the page: the operation and its params."""

    model_config = ConfigDict(extra='forbid')

    op: str
    params: dict[str, Any]


def _invoke_reply(status: int, body: dict[str, Any]) -> JSONResponse:
    return JSONResponse(status_code=status, content=body)


def build_city_router(gateway: CityGateway) -> APIRouter:
    """The City routes over one fleet gateway (shared, cached)."""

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

    @router.get('/layout')
    async def layout_read() -> dict[str, Any]:
        """The stored layout document (30 s cache); an absent or refused
        read is the stated 503 — the viewer boots the derived layout."""

        try:
            read = await gateway.layout()
        except CityUnavailable as error:
            raise HTTPException(status_code=503, detail=str(error)) from error
        return {
            'doc': read.doc,
            'captured_at': read.captured_at,
            'cache': {'stale': False, 'age_seconds': round(read.age_seconds, 1)},
        }

    @router.put('/layout')
    async def layout_write(body: LayoutDocIn) -> dict[str, Any]:
        """Persist one layout document through the served write operation;
        the ack carries the stored document. A typed Arbora refusal passes
        its code through; an absent write is the stated 503 — the edit is
        not saved and nothing changes locally."""

        try:
            saved = await gateway.save_layout(_doc_to_dict(body))
        except CityUnavailable as error:
            raise HTTPException(status_code=503, detail=str(error)) from error
        return {'doc': saved.doc, 'captured_at': saved.captured_at}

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

    @router.get('/fleet')
    async def fleet() -> dict[str, Any]:
        """The normalized catalog the city boots from (60 s cache)."""

        try:
            read = await gateway.fleet()
        except CityUnavailable as error:
            raise HTTPException(status_code=503, detail=str(error)) from error
        return {
            'servers': read.servers,
            'captured_at': read.captured_at,
            'cache': {'stale': False, 'age_seconds': round(read.age_seconds, 1)},
        }

    # ------------------------------------------------------------------
    # City-state (OVERSTORY-CITY-R047)
    # ------------------------------------------------------------------

    @router.get('/state')
    async def city_state_read() -> dict[str, Any]:
        """The served city-state snapshot.

        It carries the revision, the simulated time, the layout revision and
        the entity list. When Arbora is unavailable the route answers the
        stated 503; the browser then shows the labelled simulated fallback.
        """

        try:
            live = await gateway.get_city_state()
        except CityUnavailable as error:
            raise HTTPException(status_code=503, detail=str(error)) from error
        return {
            'revision': live['revision'],
            'simulatedAt': live.get('simulated_at'),
            'layoutRevision': live.get('layout_revision', 0),
            'entities': live.get('entities', []),
            'live': True,
        }

    @router.post('/state/heartbeat')
    async def city_state_heartbeat(body: HeartbeatIn) -> dict[str, Any]:
        """Publish the caller's own avatar move through Arbora presence.

        The body is forwarded as exactly Arbora's heartbeat params. A typed
        Arbora refusal passes its code through; an absent presence layer is
        the stated 503 and nothing is stored.
        """

        try:
            receipt = await gateway.publish_heartbeat(
                expected_revision=body.expectedRevision,
                x=body.x,
                y=body.y,
                heading=body.heading,
            )
        except CityUnavailable as error:
            raise HTTPException(status_code=503, detail=str(error)) from error
        return {'accepted': True, 'revision': receipt.get('revision')}

    return router
