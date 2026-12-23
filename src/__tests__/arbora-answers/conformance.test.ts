// spec: OVERSTORY-APPS-R050.1
import { describe, expect, it } from 'vitest'
import openapi from '@/lib/arbora-api/generated/openapi.json'
import { departureCheck } from './conformance'
import recorded from './recorded.json'

const departs = departureCheck({ openapi, recorded })
const answered = (value: unknown) => ({ ok: true, result: { value }, meta: {} })
const page = recorded['agents.tasks.list'][0].value

describe('stand-ins for arbora answers', () => {
  it('accepts what arbora answered', () => {
    for (const [operation, answers] of Object.entries(recorded))
      for (const result of answers) expect(departs(`/api/v1/ops/${operation}`, { ok: true, result })).toBe('')
  })

  it('names the operation and the field of a departure', () => {
    const list = '/api/v1/ops/agents.tasks.list'
    expect(departs(list, answered({ tasks: [], nextCursor: null }))).toMatch(/^agents\.tasks\.list: value/)
    const [task] = page.items
    expect(departs(list, answered({ ...page, items: [{ ...task, step: 'one' }] }))).toContain('step')
  })

  it('refuses an operation that nobody recorded', () => {
    expect(departs('/api/v1/ops/no.such.operation', answered({}))).toContain('no answer is recorded')
  })

  it('leaves refusals and other routes alone', () => {
    expect(departs('/api/v1/ops/agents.tasks.list', { ok: false, error: { code: 'ACCESS_DENIED' } })).toBe('')
    expect(departs('/api/enhanced/models', { models: [] })).toBe('')
  })

  it('holds no token, person or address', () => {
    expect(JSON.stringify(recorded)).not.toMatch(/https?:\/\/|eyJ[\w-]{10,}|[\w.]+@[\w.]+\.\w+|\/home\//)
  })
})
