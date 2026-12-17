"""OVERSTORY-RELEASE-R001.1: the version has one source, pyproject.toml, and the lock agrees with it."""

import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


# spec: OVERSTORY-RELEASE-R001.1
def test_the_version_has_one_source_and_the_lock_agrees():
    project = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))["project"]
    assert isinstance(project["version"], str)
    assert not (ROOT / ".bumpversion.cfg").exists()
    lock = tomllib.loads((ROOT / "uv.lock").read_text(encoding="utf-8"))
    own = [p for p in lock["package"] if p["name"] == project["name"]]
    assert [p["version"] for p in own] == [project["version"]]
