#!/usr/bin/env bash
# Build the venv the loopback arbora fixture runs from: the built overstory
# wheel together with arbora at the ref named in
# e2e/fixtures/loopback-arbora/pin.json. arbora's own requirements choose every
# other version; the medulla engine wheel among them carries the medulla-server
# binary. A commit as third argument replaces the ref, so that several jobs
# test the same arbora. arbora's lock is not used: it names a released overstory, not this one.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
pin="$here/e2e/fixtures/loopback-arbora/pin.json"
usage="usage: loopback-arbora-venv.sh <venv dir> <overstory wheel> [<arbora commit>]"
venv="$(realpath -m "${1:?$usage}")"
wheel="$(realpath -e "${2:?$usage}")"
read -r repository ref python < <(python3 -I -c '
import json, sys
p = json.load(open(sys.argv[1]))
print(p["arbora"]["repository"], p["arbora"]["ref"], p["python"])' "$pin")
rm -rf "$venv-src"
git init --quiet "$venv-src"
git -C "$venv-src" fetch --quiet --depth 1 "$repository" "${3:-$ref}"
git -C "$venv-src" checkout --quiet --detach FETCH_HEAD
commit="$(git -C "$venv-src" rev-parse HEAD)"
echo "arbora $ref is $commit"
uv venv --clear --python "$python" "$venv"
uv pip install --python "$venv/bin/python" "arbora[acp,vault] @ file://$venv-src" "overstory[test] @ file://$wheel"
engine="$("$venv/bin/python" -I -c 'from importlib.metadata import version as v; print("medulla", v("medulla"), "and scion-sdk", v("scion-sdk"))')"
# The proof of a release names the arbora commit it was made with.
if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  echo "Tested $(basename "$wheel") with arbora \`$commit\` ($ref), $engine." >> "$GITHUB_STEP_SUMMARY"
fi
