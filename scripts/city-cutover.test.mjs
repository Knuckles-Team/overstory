#!/usr/bin/env node
/**
 * @file city-cutover.test.mjs
 * @description The hard cutover of the city engine to arbora-city
 * (OVERSTORY-CITYHOST-R008): no moved path is tracked, no module imports the
 * moved code, no `OVERSTORY-CITY-` row is left in `specs/`, and each moved row
 * has exactly one alias whose target is an active row of this repository.
 * Run: `node --test scripts/city-cutover.test.mjs`.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** The paths R008 deletes (a trailing slash names a directory). */
const DELETED = [
  'src/apps/city/core/',
  'src/apps/city/schemas.ts',
  'src/apps/city/city.css',
  'src/apps/city/api.ts',
  'src/lib/scene3d/',
  'scripts/asset-kit/',
  'scripts/scene-assets.mjs',
  'e2e/city-production-world.browser.ts',
  'e2e/city-production-world.config.ts',
  'e2e/city-sandbox.browser.ts',
  'e2e/city-sandbox.config.ts',
  'agent/overstory/skills/overstory-development/references/blender-asset-pipeline.md',
  'agent/overstory/__tests__/test_city_layout.py',
  'agent/overstory/__tests__/test_city_presence.py',
  'public/city-assets/',
  'specs/arbora-city/',
]

/** The only city host tests R008 keeps. */
const KEPT_TESTS = new Set([
  'CityPage.test.tsx',
  'webmcp.test.ts',
  'transport.test.ts',
  'routesApp.test.ts',
  'surface.test.ts',
])

/** The number of `OVERSTORY-CITY-` rows `specs/arbora-city/` held before the cutover. */
const MOVED_ROWS = 153

function tracked() {
  return execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)
}

/** Every row ID that a `specs/**` table of this repository declares. */
function localRows(files) {
  const rows = new Set()
  for (const file of files.filter((f) => f.startsWith('specs/') && f.endsWith('.md'))) {
    for (const match of readFileSync(join(root, file), 'utf8').matchAll(/^\| `([A-Z][A-Z0-9-]*-R[0-9.]+)`/gm)) {
      rows.add(match[1])
    }
  }
  return rows
}

// spec: OVERSTORY-CITYHOST-R008
test('no_engine_code_or_moved_row_remains', () => {
  const files = tracked()
  for (const path of DELETED) {
    const hit = files.find((file) => (path.endsWith('/') ? file.startsWith(path) : file === path))
    assert.equal(hit, undefined, `${path} is still tracked`)
  }
  const strayTests = files.filter(
    (file) =>
      file.startsWith('src/apps/city/__tests__/') && !KEPT_TESTS.has(file.slice('src/apps/city/__tests__/'.length)),
  )
  assert.deepEqual(strayTests, [], 'only the host tests stay under src/apps/city/__tests__/')
  assert.ok(
    files.some((file) => file.startsWith('public/city-kit/')),
    'the kit is served from public/city-kit/',
  )

  const sources = files.filter(
    (file) => /^(src|e2e|scripts)\/.*\.(ts|tsx|mjs|js)$/.test(file) && file !== 'scripts/city-cutover.test.mjs',
  )
  for (const file of sources) {
    const text = readFileSync(join(root, file), 'utf8')
    assert.doesNotMatch(text, /from\s+['"]@\/(lib\/scene3d|apps\/city\/core)/, `${file} imports moved code`)
    assert.doesNotMatch(text, /import\(\s*['"]@\/(lib\/scene3d|apps\/city\/core)/, `${file} imports moved code`)
  }

  const rows = localRows(files)
  assert.deepEqual(
    [...rows].filter((id) => id.startsWith('OVERSTORY-CITY-')),
    [],
    'an OVERSTORY-CITY- row is left in specs/',
  )

  const aliases = readFileSync(join(root, '.config/spec-aliases.toml'), 'utf8')
  const moved = [...aliases.matchAll(/^"(OVERSTORY-CITY-R[0-9.]+)" = "([^"]+)"$/gm)]
  const counts = new Map()
  for (const [, id] of moved) counts.set(id, (counts.get(id) ?? 0) + 1)
  assert.equal(counts.size, MOVED_ROWS, 'one alias per moved row')
  assert.deepEqual(
    [...counts].filter(([, n]) => n !== 1),
    [],
    'a moved row has more than one alias',
  )
  assert.doesNotMatch(aliases, /^"OVERSTORY-CITY-" = /m, 'no prefix alias for the moved rows')

  for (const [, id, target] of moved) {
    assert.ok(rows.has(target), `${id} aliases ${target}, which is not a row of this repository`)
  }
})
