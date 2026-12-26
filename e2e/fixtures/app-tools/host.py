"""This web interface for one basic person, over a stand-in for arbora and a real connector.

The web interface, its authorization and its two app routes are the real ones. The
stand-in does for the two served operations what arbora does: it calls the sample
connector, and it holds a destructive tool until the call names the plan.
"""

from __future__ import annotations

import os
import sys
from collections.abc import Mapping
from pathlib import Path
from typing import Any

import uvicorn
from fastmcp import Client
from overstory import api_extensions
from overstory.host import PlanIssued
from overstory.people import Person
from overstory.server import create_agent_web_app
from pydantic_ai import Agent
from pydantic_ai.models.test import TestModel

sys.path.insert(0, str(Path(__file__).parent))
from sample_connector import mcp  # noqa: E402

PLAN = 'arbora_plan:' + 'a' * 48


async def served(
    op_id: str,
    params: Mapping[str, Any] | None = None,
    *,
    idempotency_key: str | None = None,
    plan_ref: str | None = None,
    transport: Any = None,
) -> Any:
    params = params or {}
    async with Client(mcp) as client:
        if op_id == 'fleet.resources.read':
            content = (await client.read_resource(params['uri']))[0]
            return {'text': content.text, 'mimeType': content.mimeType}
        tool = {tool.name: tool for tool in await client.list_tools()}[params['tool']]
        if tool.annotations.destructive_hint and plan_ref != PLAN:
            raise PlanIssued(PLAN)
        return (await client.call_tool(params['tool'], dict(params['arguments']))).data


async def person(_token: str) -> Person:
    roles = ('person', 'tenant:sample', 'kg:read')
    return Person(
        actor_id='usr:basic', subject='basic', tenant_id='sample', roles=roles
    )


if __name__ == '__main__':
    api_extensions.served = served
    # A listener needs a verifier. No token is verified here: `person` says who asks.
    os.environ['AUTH_JWT_JWKS_URI'] = 'https://idp.test/.well-known/jwks.json'
    os.environ['AUTH_JWT_ISSUER'] = 'https://idp.test/'
    os.environ['AUTH_JWT_AUDIENCE'] = 'overstory-sample'
    app = create_agent_web_app(
        Agent(TestModel()),
        workspace_helpers={},
        listener_host='127.0.0.1',
        person_of=person,
    )
    uvicorn.run(app, host='127.0.0.1', port=int(sys.argv[1]), log_level='warning')
