#!/usr/bin/env node
/**
 * @file city-chunk.test.mjs
 * @description Build-output proofs of the city host (OVERSTORY-CITYHOST-R002,
 * R003): the operation list comes from the arbora-city package byte for
 * byte, and the engine and `three` stay out of the shell bundle. Run after
 * `pnpm build`: `node --test scripts/city-chunk.test.mjs`.
 */
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'agent/overstory/dist')
const requireFromRoot = createRequire(join(root, 'package.json'))

function builtDist() {
  assert.ok(existsSync(join(dist, 'index.html')), `no build output at ${dist}: run pnpm build first`)
  return dist
}

/** The lowest version a `^x.y.z` or exact range admits. */
function floor(range) {
  const match = /^\^?(\d+)\.(\d+)\.(\d+)$/.exec(range)
  assert.ok(match, `unsupported range ${range}`)
  return match.slice(1, 4).map(Number)
}

/** Whether every version `host` admits is admitted by the caret range `peer`. */
function caretCovers(host, peer) {
  const [hMajor, hMinor, hPatch] = floor(host)
  const [pMajor, pMinor, pPatch] = floor(peer)
  if (!peer.startsWith('^') || !host.startsWith('^')) return host === peer
  if (pMajor !== hMajor) return false
  if (pMajor === 0 && pMinor !== hMinor) return false
  return hMinor > pMinor || (hMinor === pMinor && hPatch >= pPatch)
}

// spec: OVERSTORY-CITYHOST-R002
test('the_operations_come_from_the_package', () => {
  const out = builtDist()
  const shipped = readFileSync(join(out, 'city-operations.json'))
  const packaged = readFileSync(requireFromRoot.resolve('@knuckles-team/arbora-city/source/operations.json'))
  assert.ok(shipped.equals(packaged), 'city-operations.json differs from the package file')

  const host = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const pkg = JSON.parse(
    readFileSync(
      join(
        dirname(requireFromRoot.resolve('@knuckles-team/arbora-city/source/operations.json')),
        '../../package.json',
      ),
      'utf8',
    ),
  )
  assert.equal(pkg.name, '@knuckles-team/arbora-city')
  assert.match(host.dependencies['@knuckles-team/arbora-city'], /^\^0\.1\./)
  assert.ok(
    caretCovers(host.dependencies.three, pkg.peerDependencies.three),
    'three is outside the package peer range',
  )
  assert.ok(caretCovers(host.dependencies.zod, pkg.dependencies.zod), 'zod is outside the package range')
})

/** The chunks a document loads before any lazy route: the entry and its static imports. */
function shellChunks(out) {
  const html = readFileSync(join(out, 'index.html'), 'utf8')
  const queue = [...html.matchAll(/<script[^>]*type="module"[^>]*src="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1])
  const seen = new Set()
  while (queue.length) {
    const file = queue.shift()
    if (seen.has(file)) continue
    seen.add(file)
    const code = readFileSync(join(out, file), 'utf8')
    for (const match of code.matchAll(/(?:^|[;}\s])import\s*(?:[\w${},*\s]+from\s*)?["']\.\/([^"']+\.js)["']/g)) {
      queue.push(`assets/${match[1]}`)
    }
  }
  return seen
}

// spec: OVERSTORY-CITYHOST-R003
test('engine_and_three_load_only_in_the_city_chunk', () => {
  const out = builtDist()
  const shell = shellChunks(out)
  assert.ok(shell.size > 1, 'the entry chunk graph was not found')
  for (const file of shell) {
    const code = readFileSync(join(out, file), 'utf8')
    assert.doesNotMatch(code, /isWebGLRenderer/, `${file} in the shell bundle carries three`)
    assert.doesNotMatch(code, /city-scope/, `${file} in the shell bundle carries the arbora-city engine`)
  }
  const assets = readdirSync(join(out, 'assets'))
  const page = assets.find((file) => /^CityPage-[\w-]+\.js$/.test(file))
  assert.ok(page, 'no city route chunk in the build')
  assert.ok(!shell.has(`assets/${page}`), 'the city route chunk loads with the shell')
  assert.match(readFileSync(join(out, 'assets', page), 'utf8'), /city-scope/, 'the engine is not in the city chunk')
})
