/**
 * @file design-tokens-release.test.ts
 * @description Audit for OVERSTORY-DESIGN-R015.6: the release workflow triggers only on
 * design-tokens-v* tags and publishes the design-token package through the pipelines
 * npm lane from the package's own directory, with the tag prefix and the publish flag
 * the lane reads, and with the permissions the lane's GitHub-hosted publish job needs.
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '../..')
const WORKFLOW = join(ROOT, '.github', 'workflows', 'design-tokens-release.yml')

// spec: OVERSTORY-DESIGN-R015.6
describe('design-token release wiring (OVERSTORY-DESIGN-R015.6)', () => {
  it('release_workflow_publishes_only_from_design_tokens_tags', () => {
    const workflow = readFileSync(WORKFLOW, 'utf-8')

    // The only trigger is the design-tokens-v* tag push: no branch push and no
    // plain v* tag reaches the lane from this workflow.
    const tags = [...workflow.matchAll(/^\s*- '([^']+)'\s*$/gm)].map((match) => match[1])
    expect(tags).toEqual(['design-tokens-v*'])
    expect(workflow).toContain('push:')
    expect(workflow).not.toContain('workflow_dispatch')
    expect(workflow).not.toContain("'v*'")

    // The workflow calls the shared npm lane at its published revision and
    // points it at the package's own directory with the lane's inputs.
    expect(workflow).toContain('uses: Knuckles-Team/pipelines/.github/workflows/npm_pipeline.yml@main')
    expect(workflow).toContain('working-directory: packages/design-tokens')
    expect(workflow).toContain('package-manager: pnpm')
    expect(workflow).toContain('tag-prefix: design-tokens')
    expect(workflow).toContain('publish: true')

    // The lane's publish job needs the repository id-token for trusted
    // publishing with provenance and read access to the tagged commit.
    expect(workflow).toContain('id-token: write')
    expect(workflow).toContain('contents: read')
  })
})
