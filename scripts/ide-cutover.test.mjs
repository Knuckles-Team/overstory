// spec: OVERSTORY-IDE-R001.2
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'

const root = resolve(import.meta.dirname, '..')
const SELF = 'scripts/ide-cutover.test.mjs'

// The names the embedded frame and its bridge used. No tracked file outside `specs/` may carry one.
const RETIRED = ['VITE_IDE_ORIGIN', 'overstory-bridge', 'EDITOR_CONTEXT_POLL_MS', '/api/enhanced/editor-context']

// Every retired editor row resolves through an exact alias to the row that replaced it.
const RETIRED_ROWS = [
  'OVERSTORY-APPS-R001.4',
  ...[1, 2, 3, 4, 5, 6].map((n) => `OVERSTORY-APPS-R001.4.${String(n)}`),
  'OVERSTORY-APPS-R034',
  ...[1, 2, 3, 4, 5, 6].map((n) => `OVERSTORY-APPS-R034.${String(n)}`),
]

function trackedFiles() {
  const out = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 })
  return out
    .split('\0')
    .filter(Boolean)
    .filter((file) => !file.startsWith('specs/') && file !== SELF)
}

function isText(buffer) {
  return !buffer.subarray(0, 8000).includes(0)
}

test('the_frame_the_origin_and_the_bridge_are_gone', () => {
  const offenders = []
  for (const file of trackedFiles()) {
    let buffer
    try {
      buffer = readFileSync(resolve(root, file))
    } catch {
      continue // a path deleted in the working tree but still listed
    }
    if (!isText(buffer)) continue
    const text = buffer.toString('utf8')
    for (const name of RETIRED) if (text.includes(name)) offenders.push(`${file} names ${name}`)
  }
  assert.deepEqual(offenders, [], 'the embedded frame, its origin, its polling and its bridge must be gone')

  // The frame policy default is `frame-src 'none'`, and the setting carries no IDE origin.
  const server = readFileSync(resolve(root, 'agent/overstory/server.py'), 'utf8')
  assert.match(server, /"frame-src 'none'"/, "the frame policy default is frame-src 'none'")

  // Every retired row ID resolves through an alias.
  const aliases = readFileSync(resolve(root, '.config/spec-aliases.toml'), 'utf8')
  for (const row of RETIRED_ROWS) {
    assert.match(
      aliases,
      new RegExp(`^"${row.replaceAll('.', '\\.')}" = "OVERSTORY-IDE-R001[.0-9]*"$`, 'm'),
      `${row} has no alias`,
    )
  }
})
