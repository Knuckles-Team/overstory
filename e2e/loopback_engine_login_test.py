"""A real person's account in a real engine signs in through the installed page.

arbora ships the harness: it starts an engine, a key store and the arbora host
with this wheel, creates the accounts, and drives a browser through sign-in,
use, a refused account, revocation and sign-out. This test runs that harness
unchanged from the arbora sources beside the venv.
"""

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

REPOSITORY = Path(__file__).resolve().parents[1]
ARBORA = Path(sys.prefix).with_name(Path(sys.prefix).name + '-src')
HARNESS = ARBORA / 'tests' / 'qualification' / 'browser'
BOOT_FILES = (
    'test_real_boot.py',
    '_boot_connector.py',
    '_boot_model.py',
    '_boot_ingest_connector.py',
)


def _commit(repository: Path) -> str:
    return subprocess.run(
        ['git', '-C', str(repository), 'rev-parse', 'HEAD'],
        check=True,
        capture_output=True,
        text=True,
    ).stdout.strip()


def _python_half(folder: Path) -> None:
    (folder / 'tests').mkdir(parents=True)
    for name in ('__init__.py', '_boot_diagnostics.py'):
        shutil.copyfile(ARBORA / 'tests' / name, folder / 'tests' / name)
    for source in [ARBORA / 'tests' / name for name in BOOT_FILES]:
        shutil.copyfile(source, folder / source.name)
    for source in HARNESS.glob('*.py'):
        shutil.copyfile(source, folder / source.name)


@pytest.fixture
def browser_half():
    """Below the repository, so that node finds the locked browser package."""
    folder = REPOSITORY / 'test-results' / 'engine-login'
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    for source in HARNESS.glob('*.mjs'):
        shutil.copyfile(source, folder / source.name)
    yield folder / 'browser.mjs'
    shutil.rmtree(folder)


# spec: OVERSTORY-IDENTITY-R003.2.2
@pytest.mark.spec('OVERSTORY-IDENTITY-R003.2.2')
def test_an_engine_account_signs_in_and_out(tmp_path, browser_half):
    vault = os.environ['QUALIFICATION_VAULT_BINARY']
    code, output = tmp_path / 'code', tmp_path / 'public'
    _python_half(code)
    allowed = ('PATH', 'HOME', 'LANG')
    browsers = os.environ.get('PLAYWRIGHT_BROWSERS_PATH') or str(
        Path.home() / '.cache' / 'ms-playwright'
    )
    result = subprocess.run(
        [sys.executable, '-I', str(code / 'qualify.py')],
        cwd=code,
        env={
            **{name: os.environ[name] for name in allowed if name in os.environ},
            # The harness composes a part of arbora in its own process, which must
            # not read the settings of the person who runs this test.
            'XDG_CONFIG_HOME': str(tmp_path / 'settings'),
            'XDG_DATA_HOME': str(tmp_path / 'data'),
            # The browser gets a home of its own, where no browser is installed.
            'PLAYWRIGHT_BROWSERS_PATH': browsers,
            'RUNNER_TEMP': str(tmp_path),
            'QUALIFICATION_VAULT_BINARY': vault,
            'QUALIFICATION_BROWSER_SCRIPT': str(browser_half),
            'QUALIFICATION_OUTPUT': str(output),
            'QUALIFICATION_ARBORA_COMMIT': _commit(ARBORA),
            'QUALIFICATION_OVERSTORY_COMMIT': _commit(REPOSITORY),
        },
        timeout=1500,
    )
    receipt = output / 'receipt.json'
    assert receipt.is_file(), 'the installed versions are not what the harness expects'
    assert json.loads(receipt.read_text())['status'] == 'passed', receipt.read_text()
    assert result.returncode == 0
