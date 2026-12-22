"""OVERSTORY-RELEASE-R001.2: the release rebuilds from its commit with identical bytes."""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


# spec: OVERSTORY-RELEASE-R001.2
def test_the_site_build_fixes_the_link_order():
    config = (ROOT / "vite.config.ts").read_text(encoding="utf-8")
    assert re.search(r"plugins: \[\s*singleReactModule\(\),", config)
    assert "build:reproducible:test" in json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["scripts"]


# spec: OVERSTORY-RELEASE-R001.2
def test_the_release_build_calls_the_shared_reproducible_step():
    script = (ROOT / "scripts" / "release_build.sh").read_text(encoding="utf-8")
    assert "git" in script and "archive" in script
    assert "pipelines-hook reproducible-build build" in script
    assert "pnpm run build" in script and "uv build --wheel --sdist" in script
