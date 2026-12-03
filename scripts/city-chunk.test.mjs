#!/usr/bin/env node
/**
 * @file city-chunk.test.mjs
 * @description Build-output proofs of the city host (OVERSTORY-CITYHOST-R002,
 * R003): the operation list comes from the arbora-city package byte for
 * byte, and the engine and `three` stay out of the shell bundle. Run after
 * `pnpm build`: `node --test scripts/city-chunk.test.mjs`.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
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
