// spec: OVERSTORY-RELEASE-R001.2
// Two builds of one tree must give identical bytes: every file of the built site, same names, same content.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')

async function tree(directory, base = directory, found = {}) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) await tree(path, base, found)
    else found[path.slice(base.length + 1)] = createHash('sha256').update(await readFile(path)).digest('hex')
  }
  return found
}

const work = await mkdtemp(join(tmpdir(), 'overstory-reproducible-'))
try {
  const builds = []
  for (const label of ['first', 'second']) {
    const out = join(work, label)
    execFileSync('pnpm', ['exec', 'vite', 'build', '--outDir', out, '--emptyOutDir'], {
      cwd: root,
      env: { ...process.env, SOURCE_DATE_EPOCH: '0' },
      stdio: 'ignore',
    })
    builds.push(await tree(out))
  }
  const [first, second] = builds
  assert.ok(Object.keys(first).length > 0, 'the build produced no files')
  assert.deepEqual(second, first, 'two builds of one tree produced different bytes')
} finally {
  await rm(work, { recursive: true, force: true })
}
