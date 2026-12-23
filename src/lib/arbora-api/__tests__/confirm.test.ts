// spec: OVERSTORY-API-R011.7
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { askPerson, currentRequest, onRequest } from '../confirm'
import { CHANGE_WORDS, changeWords, shownValues } from '../confirm-words'
import openapi from '../generated/openapi.json'
import { CANCELLED, invoke } from '../invoke'

const meta = { registry_digest: 'digest', api_version: 'v1' }
const PLAN = `arbora_plan:${'a'.repeat(48)}`
const saved = { ok: true, result: { saved: true }, meta }

function held(details: Record<string, unknown> = {}, code = 'CONFIRMATION_REQUIRED') {
  return { ok: false, error: { code, source: 'arbora', message: 'held', retryable: false, details }, meta }
}

interface Sent {
  headers: Record<string, string>
  body: Record<string, unknown>
}

/** Arbora with these answers in this order; returns what it received. */
function arbora(...answers: object[]): Sent[] {
  const sent: Sent[] = []
  vi.stubGlobal('fetch', async (url: string, init: { headers: Record<string, string>; body?: string }) => {
    if (url === '/auth/session')
      return { ok: true, status: 200, json: async () => ({ authenticated: true, csrf_token: 'c' }) }
    sent.push({ headers: init.headers, body: JSON.parse(init.body ?? '{}') as Record<string, unknown> })
    const answer = answers[sent.length - 1] as { ok: boolean }
    return { ok: answer.ok, status: answer.ok ? 200 : 428, json: async () => answer }
  })
  return sent
}

let away: (() => void) | undefined
/** A person who looks at each question and says this. */
function person(yes: boolean): string[] {
  const seen: string[] = []
  away = onRequest(() => {
    const request = currentRequest()
    if (!request) return
    seen.push(request.op)
    request.answer(yes)
  })
  return seen
}

afterEach(() => {
  away?.()
  away = undefined
  vi.unstubAllGlobals()
})

const save = () =>
  invoke('memory.files.save', { doc_id: 'a', content: 'text' }, z.object({ saved: z.boolean() }), {
    idempotencyKey: 'key',
  })

describe('a change that arbora holds', () => {
  it('runs once with the plan after the person confirmed', async () => {
    const sent = arbora(held({ cause: 'uncalibrated' }), held({ plan_ref: PLAN }), saved)
    const seen = person(true)
    await expect(save()).resolves.toEqual({ saved: true })
    expect(seen).toEqual(['memory.files.save'])
    expect(sent.map(({ body }) => body.require_plan)).toEqual([undefined, true, true])
    expect(sent.map(({ headers }) => headers['Arbora-Plan-Ref'])).toEqual([undefined, undefined, PLAN])
    expect(sent[2].body).toEqual({ doc_id: 'a', content: 'text', require_plan: true })
    expect(sent[2].headers['Idempotency-Key']).toBe('key')
  })

  it('uses the plan that the first refusal already carries', async () => {
    const sent = arbora(held({ plan_ref: PLAN }), saved)
    person(true)
    await save()
    expect(sent).toHaveLength(2)
    expect(sent[1].body).toEqual({ doc_id: 'a', content: 'text' })
  })

  it('changes nothing when the person cancels', async () => {
    const sent = arbora(held({ plan_ref: PLAN }), saved)
    person(false)
    await expect(save()).rejects.toMatchObject({ code: CANCELLED })
    expect(sent).toHaveLength(1)
  })

  it('never confirms by itself', async () => {
    const sent = arbora(held({ plan_ref: PLAN }))
    await expect(save()).rejects.toMatchObject({ code: 'CONFIRMATION_REQUIRED' })
    expect(sent).toHaveLength(1)
  })

  it('leaves a step-up to its own page and asks nothing about a read', async () => {
    const seen = person(true)
    arbora(held({ cause: 'uncalibrated' }), held({ plan_ref: PLAN }, 'STEP_UP_REQUIRED'))
    await expect(save()).rejects.toMatchObject({ code: 'STEP_UP_REQUIRED' })
    arbora(held({ plan_ref: PLAN }))
    await expect(invoke('memory.read', {}, z.unknown())).rejects.toMatchObject({ code: 'CONFIRMATION_REQUIRED' })
    expect(seen).toEqual([])
  })
})

describe('the question', () => {
  it('counts as cancelled when its view or the dialog goes away', async () => {
    const leave = onRequest(() => undefined)
    const view = new AbortController()
    const first = askPerson({ op: 'memory.delete', params: {} }, view.signal)
    const second = askPerson({ op: 'memory.delete', params: {} })
    view.abort()
    await expect(first).resolves.toBe(false)
    leave()
    await expect(second).resolves.toBe(false)
    expect(currentRequest()).toBeNull()
  })

  it('names secrets and never shows them', () => {
    const shown = shownValues({ client_secret: 'abc', doc_id: 'a', content_digest: 'x', long: 'y'.repeat(500) })
    expect(JSON.stringify(shown)).not.toContain('abc')
    expect(shown.map(({ name }) => name)).toEqual(['client secret', 'doc id', 'long'])
    expect(shown[2].value).toContain('(500 characters)')
  })
})

function sources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return ['__tests__', 'generated'].includes(entry.name) ? [] : sources(path)
    return /\.tsx?$/.test(entry.name) ? [path] : []
  })
}

describe('every change of the page', () => {
  it('has words of its own', () => {
    const served = new Set(Object.keys(openapi.paths).map((path) => path.replace('/api/v1/ops/', '')))
    const reads = /\.(list|get|read|status|check|export|verify|mapping_dry_run|current|search|explain|preview|spec)$/
    const wordless = new Set<string>()
    for (const file of sources('src')) {
      const source = readFileSync(file, 'utf8')
      if (!source.includes('idempotencyKey')) continue
      for (const [, op] of source.matchAll(/['"]([a-z][a-z_]*(?:\.[A-Za-z_]+)+)['"]/g))
        if (served.has(op) && !reads.test(op) && CHANGE_WORDS[op] === undefined) wordless.add(op)
    }
    expect([...wordless]).toEqual([])
  })

  it('names an operation without words', () => {
    expect(changeWords('new.thing', {})).toContain('new.thing')
  })
})
