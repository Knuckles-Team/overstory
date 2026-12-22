"""The city operation allowlist and the credential strip (OVERSTORY-CITYHOST-R006).

The package ``@knuckles-team/arbora-city`` names the Arbora operations it may
call in ``operations.json``. The build copies that file beside ``index.html``
as ``city-operations.json``. The host loads it once at startup and refuses
every operation it does not list.
"""

from __future__ import annotations

import json
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

#: The file the build writes beside ``index.html``.
CITY_OPERATIONS_FILENAME = 'city-operations.json'

#: Mapping keys that never reach the browser, compared in lower case.
SECRET_KEYS = frozenset(
    {'token', 'secret', 'password', 'authorization', 'cookie', 'api_key'}
)


@dataclass(frozen=True)
class CityOperation:
    """One allowlisted operation: its id and whether it reads or writes.

    ``plan`` is false only for a write that has no plan to confirm.
    """

    op: str
    verb: Literal['ask', 'write']
    plan: bool = True


def load_city_operations(dist_path: Path) -> tuple[CityOperation, ...] | None:
    """Read ``<dist>/city-operations.json``; ``None`` when absent or invalid.

    The file is a list of ``{ op, verb }`` entries. ``verb`` is ``ask`` or
    ``write`` and no ``op`` repeats. A write entry may add ``plan: false``. Any other shape is invalid as a whole,
    never partly accepted.
    """

    try:
        payload = json.loads(
            (dist_path / CITY_OPERATIONS_FILENAME).read_text(encoding='utf-8')
        )
    except (OSError, UnicodeError, json.JSONDecodeError):
        return None
    if not isinstance(payload, list):
        return None
    operations: list[CityOperation] = []
    seen: set[str] = set()
    for entry in payload:
        if not isinstance(entry, Mapping) or set(entry) - {'plan'} != {'op', 'verb'}:
            return None
        op, verb = entry['op'], entry['verb']
        if not isinstance(op, str) or not op or op in seen:
            return None
        if verb not in ('ask', 'write'):
            return None
        plan = entry.get('plan', True)
        if not isinstance(plan, bool) or (not plan and verb != 'write'):
            return None
        seen.add(op)
        operations.append(CityOperation(op=op, verb=verb, plan=plan))
    return tuple(operations)


def strip_secret_keys(value: Any) -> Any:
    """The value without any mapping key named like a credential, at any depth."""

    if isinstance(value, Mapping):
        return {
            key: strip_secret_keys(item)
            for key, item in value.items()
            if not (isinstance(key, str) and key.lower() in SECRET_KEYS)
        }
    if isinstance(value, list):
        return [strip_secret_keys(item) for item in value]
    return value
