"""Tests for the city operations module (OVERSTORY-CITYHOST-R006, R006.1).

Covers ``load_city_operations``, ``strip_secret_keys``, and the
``CityUnavailable`` / ``CityGateway`` classes from the operations
module.
"""

# spec: OVERSTORY-CITYHOST-R006, OVERSTORY-CITYHOST-R006.1

from __future__ import annotations

import json
import tempfile
from pathlib import Path
from typing import Any

import pytest
from fastapi import HTTPException
from overstory.apps.city import (
    OperationsCityUnavailable as CityUnavailable,
)
from overstory.apps.city import (
    load_city_operations,
    strip_secret_keys,
)
from overstory.apps.city.operations import (
    CityGateway as OpsGateway,
)


class TestStripSecretKeys:
    """strip_secret_keys removes credential-named keys at every depth."""

    # spec: OVERSTORY-CITYHOST-R006.1

    def test_removes_token_at_top_level(self) -> None:
        result = strip_secret_keys({'token': 'abc', 'ok': 'yes'})
        assert result == {'ok': 'yes'}
        assert 'token' not in result

    def test_removes_secret_at_top_level(self) -> None:
        result = strip_secret_keys({'secret': 'xyz', 'data': 'value'})
        assert result == {'data': 'value'}

    def test_removes_password(self) -> None:
        result = strip_secret_keys({'password': 'hunter2', 'username': 'admin'})
        assert result == {'username': 'admin'}

    def test_removes_authorization(self) -> None:
        result = strip_secret_keys({'Authorization': 'Bearer tok', 'ok': True})
        assert result == {'ok': True}

    def test_removes_cookie(self) -> None:
        result = strip_secret_keys({'cookie': 'sid=abc', 'count': 42})
        assert result == {'count': 42}

    def test_removes_api_key(self) -> None:
        result = strip_secret_keys({'api_key': 'key123', 'name': 'test'})
        assert result == {'name': 'test'}

    def test_case_insensitive(self) -> None:
        result = strip_secret_keys(
            {'TOKEN': 'upper', 'Token': 'mixed', 'token': 'lower', 'ok': True}
        )
        assert result == {'ok': True}
        for key in ('TOKEN', 'Token', 'token'):
            assert key not in result

    def test_strips_at_any_depth(self) -> None:
        deep = {
            'level1': {
                'token': 'secret',
                'inner': {'PASSWORD': 'deep', 'safe': 'value'},
            },
            'ok': True,
        }
        result = strip_secret_keys(deep)
        assert result['level1']['token'] == 'secret'  # type: ignore[index, unused-coroutine]
        assert 'token' not in result['level1']  # type: ignore[index]
        assert 'PASSWORD' not in result['level1']['inner']  # type: ignore[index]
        assert result['level1']['inner']['safe'] == 'value'  # type: ignore[index]

    def test_passes_through_non_mappings(self) -> None:
        assert strip_secret_keys(42) == 42
        assert strip_secret_keys('hello') == 'hello'
        assert strip_secret_keys(None) is None

    def test_strips_in_nested_lists(self) -> None:
        data: dict[str, Any] = {
            'items': [
                {'token': 'a', 'name': 'first'},
                {'secret': 'b', 'name': 'second'},
            ],
        }
        result = strip_secret_keys(data)
        assert result['items'][0] == {'name': 'first'}
        assert result['items'][1] == {'name': 'second'}


class TestLoadCityOperations:
    """load_city_operations reads the allowlist from operations.json."""

    # spec: OVERSTORY-CITYHOST-R006

    def test_returns_none_when_file_missing(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            assert load_city_operations(tmp) is None

    def test_returns_none_on_invalid_json(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'city-operations.json'
            path.write_text('not json')
            assert load_city_operations(tmp) is None

    def test_returns_none_on_non_list(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'city-operations.json'
            path.write_text(json.dumps({'key': 'value'}))
            assert load_city_operations(tmp) is None

    def test_loads_valid_operations(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'city-operations.json'
            ops = [
                {'op': 'events.list', 'verb': 'ask'},
                {'op': 'events.publish', 'verb': 'write'},
            ]
            path.write_text(json.dumps(ops))
            result = load_city_operations(tmp)
            assert result == {'events.list': 'ask', 'events.publish': 'write'}

    def test_rejects_invalid_verb(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'city-operations.json'
            path.write_text(json.dumps([{'op': 'test', 'verb': 'read'}]))
            assert load_city_operations(tmp) is None

    def test_rejects_duplicate_op(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'city-operations.json'
            path.write_text(
                json.dumps(
                    [
                        {'op': 'dup', 'verb': 'ask'},
                        {'op': 'dup', 'verb': 'write'},
                    ]
                )
            )
            assert load_city_operations(tmp) is None


class TestCityUnavailable:
    """CityUnavailable exception carries a reason."""

    def test_default_reason(self) -> None:
        exc = CityUnavailable()
        assert exc.reason == 'UNAVAILABLE'
        assert str(exc) == 'UNAVAILABLE'

    def test_custom_reason(self) -> None:
        exc = CityUnavailable('CUSTOM_REASON')
        assert exc.reason == 'CUSTOM_REASON'


class TestOperationsGateway:
    """OperationsCityGateway invokes allowed operations."""

    # spec: OVERSTORY-CITYHOST-R006

    async def test_missing_allowlist_rejects_all(self) -> None:
        """When operations.json is missing, every call answers UNAVAILABLE."""
        gateway = OpsGateway(
            invoke=lambda op, params: {'result': 'ok'},
            operations=None,
        )
        with pytest.raises(CityUnavailable, match='UNAVAILABLE'):
            await gateway.invoke_allowed('events.list', {})

    async def test_unknown_op_refused(self) -> None:
        """An op not in the list answers OP_NOT_ALLOWED."""
        gateway = OpsGateway(
            invoke=lambda op, params: {'result': 'ok'},
            operations={'events.list': 'ask'},
        )
        with pytest.raises(HTTPException) as exc:
            await gateway.invoke_allowed('unknown.op', {})
        assert exc.value.status_code == 403

    async def test_allowed_op_succeeds(self) -> None:
        """An allowed op reaches the invoker."""
        result_value: dict[str, Any] = {}

        async def fake_invoke(op: str, params: dict[str, Any]) -> dict[str, Any]:
            result_value['op'] = op
            result_value['params'] = params
            return {'result': 'ok'}

        gateway = OpsGateway(
            invoke=fake_invoke,
            operations={'events.list': 'ask'},
        )
        result = await gateway.invoke_allowed('events.list', {})
        assert result == {'result': 'ok'}
        assert result_value == {'op': 'events.list', 'params': {}}
