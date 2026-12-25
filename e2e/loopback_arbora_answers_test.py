"""The recorded answers behind the page tests are what arbora still answers.

arbora publishes no shape for some operations the pages call. For those, the tests use
 `src/__tests__/arbora-answers/recorded.json`: answers of a real arbora over a real
engine, for a real task of its test model. This test asks the same questions again and
fails when an answer has another shape. Set `RECORD_ARBORA_ANSWERS=1` to write the file.
"""

import json
import os
import sys
import time
import uuid
from pathlib import Path
from typing import Any

import httpx
import pytest

ARBORA = Path(sys.prefix).with_name(Path(sys.prefix).name + '-src')
RECORDED = (
    Path(__file__).resolve().parents[1]
    / 'src'
    / '__tests__'
    / 'arbora-answers'
    / 'recorded.json'
)
ADMINISTRATION = (
    'agent:library-read',
    'identity:admin',
    'identity:read',
    'kg:read',
    'kg:write',
    'loops:read',
    'memory:read',
    'memory:write',
    'rbac:elevation-read',
)


class Caller:
    """One signed-in caller of the served operations."""

    def __init__(self, stack, roles):
        self._stack, self._roles = stack, roles
        self.answers, self.refusals = {}, {}

    def _post(self, operation, params, headers):
        return httpx.post(
            f'{self._stack["base_url"]}/api/v1/ops/{operation}',
            json=params,
            headers=headers,
            timeout=60,
        ).json()

    def ask(self, operation, params):
        from tests.test_real_boot import OPERATOR_SUBJECT

        token = self._stack['issuer'].token(
            OPERATOR_SUBJECT, roles=(*self._stack['token_roles'], *self._roles)
        )
        headers = {
            'Authorization': f'Bearer {token}',
            'Idempotency-Key': uuid.uuid4().hex,
        }
        answer = self._post(operation, params, headers)
        plan = (answer.get('error') or {}).get('details', {}).get('plan_ref')
        if plan:
            answer = self._post(operation, params, {**headers, 'Arbora-Plan-Ref': plan})
        if answer.get('ok') is True:
            self.answers.setdefault(operation, []).append(answer['result'])
            return answer['result']
        self.refusals[operation] = answer.get('error', answer)
        return None


def _finished_task(caller, stack):
    """One task that the fixture's model answered, as the served list names it."""
    from tests.test_real_boot import _a2a, _boot_message

    message = {'message': _boot_message('answer the boot question')}
    streamed = _a2a(stack, 'message/stream', message, stack['token'])
    assert streamed.status_code == 200, streamed.text
    ends = time.monotonic() + 120
    while True:
        listed = caller.ask('agents.tasks.list', {'limit': 50})
        assert listed, (caller.refusals, streamed.text)
        tasks = listed['value']['items']
        if tasks and tasks[0]['state'] in ('done', 'failed'):
            caller.answers['agents.tasks.list'] = [listed]
            return tasks[0]
        assert time.monotonic() < ends, (tasks, streamed.text)
        time.sleep(1)


def _read_work(caller, stack):
    task = _finished_task(caller, stack)
    caller.ask('agents.tasks.get', {'task_id': task['task_id']})
    for operation in ('runs.get', 'runs.current_plan', 'runs.execution_graph'):
        caller.ask(operation, {'run_id': task['run_id']})


def _read_services(caller):
    caller.ask('models.list', {})
    caller.ask('fleet.status', {'servers': []})
    caller.ask('fleet.catalog.list', {'browse': True, 'limit': 100, 'cursor': None})
    caller.ask('fleet.connections.state', {})
    note = {'key': 'recorded-note', 'value': {'title': 'Note', 'text': 'A short note.'}}
    caller.ask('memory.write', note)
    caller.ask(
        'memory.list', {'namespace': 'default', 'scope': 'principal', 'limit': 200}
    )
    caller.ask('retrieval.search', {'query': 'note'})
    caller.ask('retrieval.context.search', {'query': 'note'})
    caller.ask('memory.files.list', {})
    caller.ask('preferences.set', {'value': {'theme': 'dark'}})
    caller.ask('preferences.get', {})
    caller.ask('agents.goals.list', {})
    caller.ask('evolution.proposals.list', {})
    caller.ask('memory.delete', {'key': 'recorded-note'})


def _administer(caller):
    person = {'username': 'recorded-person', 'roles': [], 'groups': []}
    caller.ask('identity.users.create', person)
    for kind in (
        'users',
        'service_accounts',
        'groups',
        'roles',
        'providers',
        'sessions',
        'api_keys',
        'audit',
    ):
        caller.ask(f'identity.{kind}.list', {})
    for operation in (
        'identity.policy.get',
        'identity.mode.get',
        'identity.audit.verify',
        'identity.audit.export',
        'access.elevation.list',
        'project.mode.get',
        'decision.list',
        'dashboard.list',
        'development.proposal.list',
    ):
        caller.ask(operation, {})


def shape(value):
    """The kinds of a value and its parts; ids, texts and numbers do not count."""
    if isinstance(value, dict):
        return {name: shape(part) for name, part in sorted(value.items())}
    if isinstance(value, list):
        return [shape(part) for part in value[:1]]
    if isinstance(value, bool):
        return 'boolean'
    if isinstance(value, (int, float)):
        return 'number'
    return 'null' if value is None else 'text'


def differences(old, new, at=''):
    """Where two shapes disagree; a null or an empty list has no kind."""
    if 'null' in (old, new) or [] in (old, new):
        return []
    if isinstance(old, dict) and isinstance(new, dict):
        lost = [f'{at}.{name} is gone' for name in old.keys() - new.keys()]
        added = [f'{at}.{name} is new' for name in new.keys() - old.keys()]
        shared = [
            line
            for name in sorted(old.keys() & new.keys())
            for line in differences(old[name], new[name], f'{at}.{name}')
        ]
        return sorted(lost + added) + shared
    if isinstance(old, list) and isinstance(new, list):
        return differences(old[0], new[0], f'{at}[]')
    return [] if old == new else [f'{at} was {old}, is {new}']


def _asked():
    from tests.test_real_boot import _booted_stack

    seen: dict[str, Any] = {}
    with _booted_stack(before_serve=seen.update) as stack:
        stack['issuer'] = seen['issuer']
        caller = Caller(stack, ADMINISTRATION)
        _read_work(caller, stack)
        _read_services(caller)
        _administer(caller)
    return caller


# spec: OVERSTORY-APPS-R050.1
@pytest.mark.spec('OVERSTORY-APPS-R050.1')
def test_arbora_still_answers_in_the_recorded_shapes():
    sys.path.insert(0, str(ARBORA))
    caller = _asked()
    if os.environ.get('RECORD_ARBORA_ANSWERS'):
        RECORDED.parent.mkdir(exist_ok=True)
        RECORDED.write_text(json.dumps(caller.answers, indent=2, sort_keys=True) + '\n')
        print(json.dumps(caller.refusals, indent=1))
    recorded = json.loads(RECORDED.read_text())
    assert recorded.keys() == caller.answers.keys(), caller.refusals
    found = {
        operation: differences(shape(old), shape(new))
        for operation, answers in recorded.items()
        for old, new in zip(answers, caller.answers[operation], strict=True)
    }
    assert not {name: lines for name, lines in found.items() if lines}
