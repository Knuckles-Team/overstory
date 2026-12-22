"""A cache upload never decides a CI run whose tests passed."""

from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
JOBS = yaml.safe_load((ROOT / '.github/workflows/ci.yml').read_text())['jobs']
STEPS = [step for job in JOBS.values() for step in job.get('steps', [])]


def test_every_cache_upload_is_bounded_and_cannot_fail_its_job() -> None:
    saves = [s for s in STEPS if s.get('uses', '').startswith('actions/cache/save@')]
    assert saves
    for step in saves:
        assert step.get('continue-on-error') is True, step['name']
        assert step.get('timeout-minutes', 60) <= 5, step['name']
    # These forms upload in a post step, which takes no limit of its own.
    for step in STEPS:
        assert not step.get('uses', '').startswith('actions/cache@'), step
        if step.get('uses', '').startswith('actions/setup-node@'):
            assert 'cache' not in step['with'], step


def test_only_main_saves_the_package_store() -> None:
    steps = JOBS['tests']['steps']
    names = [step.get('name') for step in steps]
    save = steps[names.index('Save the pnpm store')]
    assert "github.event_name == 'push'" in save['if']
    assert "github.ref == 'refs/heads/main'" in save['if']
    assert names.index('Save the pnpm store') > max(
        i for i, name in enumerate(names) if name and 'test suite' in name
    )
