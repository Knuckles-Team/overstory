#!/usr/bin/env bash
# Build the venv the loopback arbora fixture runs from: the built overstory
# wheel together with arbora at the ref named in
# e2e/fixtures/loopback-arbora/pin.json. arbora's own requirements choose every
# other version; the medulla engine wheel among them carries the medulla-server
# binary. arbora's lock is not used: it names a released overstory, not this one.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
pin="$here/e2e/fixtures/loopback-arbora/pin.json"
usage="usage: loopback-arbora-venv.sh <venv dir> <overstory wheel>"
venv="$(realpath -m "${1:?$usage}")"
wheel="$(realpath -e "${2:?$usage}")"
read -r repository ref python < <(python3 -I -c '
import json, sys
p = json.load(open(sys.argv[1]))
print(p["arbora"]["repository"], p["arbora"]["ref"], p["python"])' "$pin")
rm -rf "$venv-src"
git clone --quiet --depth 1 --branch "$ref" "$repository" "$venv-src"
echo "arbora $ref is $(git -C "$venv-src" rev-parse HEAD)"
uv venv --clear --python "$python" "$venv"
uv pip install --python "$venv/bin/python" "arbora[acp,vault] @ file://$venv-src" "overstory[test] @ file://$wheel"
