/** @file IdentityRecords.tsx The lists of the admin console, each read from one identity operation. */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  invokeIdentity,
  type IdentityApiKey,
  type IdentityEvent,
  type IdentityGroup,
  type IdentityOp,
  type IdentityPage,
  type IdentityProvider,
  type IdentityReply,
  type IdentityRole,
  type IdentitySession,
  type IdentityUser,
} from '@/lib/arbora-api/identity'

const PAGE_SIZE = 50

/** How one record of a list reads: its name, a state and what a person has to know. */
interface Row {
  id: string
  name: string
  state?: string
  detail?: string
  /** False for a record on which the action of the list has no effect any more. */
  actionable?: boolean
}

interface RowAction {
  label: string
  done: string
  run: (id: string) => Promise<IdentityReply<unknown>>
}

interface ListSpec<T> {
  title: string
  description: string
  op: IdentityOp
  row: (item: T) => Row
}

const moment = (ms: number | null | undefined) => (ms ? new Date(ms).toLocaleString() : 'never')
const words = (items: readonly string[] | null | undefined) => (items && items.length > 0 ? items.join(', ') : 'none')

function useRecords<T>(op: IdentityOp, paged: boolean, userId: string | undefined) {
  const [state, setState] = useState<IdentityReply<IdentityPage<T>> | null>(null)
  const read = useCallback(
    (cursor?: string) =>
      invokeIdentity<IdentityPage<T>>(op, {
        ...(paged ? { limit: PAGE_SIZE } : {}),
        ...(cursor ? { cursor } : {}),
        ...(userId ? { user_id: userId } : {}),
      }),
    [op, paged, userId],
  )
  useEffect(() => {
    let active = true
    setState(null)
    void read().then((reply) => {
      if (active) setState(reply)
    })
    return () => {
      active = false
    }
  }, [read])
  const refresh = async () => {
    setState(await read())
  }
  const more = async () => {
    if (state?.kind !== 'ready' || !state.result.next_cursor) return
    const next = await read(state.result.next_cursor)
    if (next.kind !== 'ready') {
      setState(next)
      return
    }
    setState({
      kind: 'ready',
      result: { items: [...state.result.items, ...next.result.items], next_cursor: next.result.next_cursor },
    })
  }
  return { state, refresh, more }
}

function RecordRow({ row, action, onAction }: { row: Row; action?: RowAction; onAction: (id: string) => void }) {
  return (
    <li className="rounded border p-2">
      <strong className="[overflow-wrap:anywhere]">{row.name}</strong>
      {row.state && <span className="ml-2 text-muted-foreground">{row.state}</span>}
      {row.detail && <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{row.detail}</p>}
      {action && row.actionable !== false && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="mt-1"
          aria-label={`${action.label} ${row.name}`}
          onClick={() => {
            onAction(row.id)
          }}
        >
          {action.label}
        </Button>
      )}
    </li>
  )
}

function RecordList<T>({
  spec,
  action,
  userId,
  paged = false,
}: {
  spec: ListSpec<T>
  action?: RowAction
  userId?: string
  paged?: boolean
}) {
  const { state, refresh, more } = useRecords<T>(spec.op, paged, userId)
  const [outcome, setOutcome] = useState<string | null>(null)
  const act = async (id: string) => {
    if (!action) return
    const reply = await action.run(id)
    setOutcome(reply.kind === 'ready' ? action.done : reply.message)
    if (reply.kind === 'ready') await refresh()
  }
  const items = state?.kind === 'ready' ? state.result.items : []
  return (
    <Card>
      <CardHeader>
        <CardTitle>{spec.title}</CardTitle>
        <CardDescription>{spec.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={state === null}
          onClick={() => {
            refresh().catch(() => undefined)
          }}
        >
          Refresh
        </Button>
        {state === null && <p role="status">Loading…</p>}
        {state !== null && state.kind !== 'ready' && <p role="status">{state.message}</p>}
        {state?.kind === 'ready' && items.length === 0 && <p role="status">No records reported.</p>}
        <ul className="space-y-2">
          {items.map(spec.row).map((row) => (
            <RecordRow
              key={row.id}
              row={row}
              action={action}
              onAction={(id) => {
                act(id).catch(() => undefined)
              }}
            />
          ))}
        </ul>
        {state?.kind === 'ready' && state.result.next_cursor && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              more().catch(() => undefined)
            }}
          >
            Load more
          </Button>
        )}
        {outcome && <p role="status">{outcome}</p>}
      </CardContent>
    </Card>
  )
}

const SERVICE_ACCOUNTS: ListSpec<IdentityUser> = {
  title: 'Service accounts',
  description: 'Accounts that programs sign in with.',
  op: 'identity.service_accounts.list',
  row: (item) => ({ id: item.principal_id, name: item.username, state: item.status, detail: words(item.roles) }),
}
const GROUPS: ListSpec<IdentityGroup> = {
  title: 'Groups',
  description: 'Every member of a group holds the roles of the group.',
  op: 'identity.groups.list',
  row: (item) => ({
    id: item.group_id,
    name: item.name,
    state: `${String(Object.keys(item.members).length)} members`,
    detail: `Roles: ${words(item.roles)}`,
  }),
}
const ROLES: ListSpec<IdentityRole> = {
  title: 'Roles and scopes',
  description: 'What each role may do.',
  op: 'identity.roles.list',
  row: (item) => ({
    id: item.role_id,
    name: item.name,
    detail: [item.description, `Scopes: ${words(item.scopes)}`].filter(Boolean).join(' '),
  }),
}
const PROVIDERS: ListSpec<IdentityProvider> = {
  title: 'Identity providers',
  description: 'External services that people sign in with.',
  op: 'identity.providers.list',
  row: (item) => ({
    id: item.idp_id,
    name: item.display_name,
    state: item.enabled ? 'enabled' : 'disabled',
    detail: `${item.kind}, id ${item.idp_id}`,
  }),
}
const EVENTS: ListSpec<IdentityEvent> = {
  title: 'Identity audit',
  description: 'Changes to accounts, roles and sign-in, in the order they were made.',
  op: 'identity.audit.list',
  row: (item) => ({
    id: String(item.seq),
    name: typeof item.event === 'string' ? item.event : JSON.stringify(item.event),
    state: moment(item.at_ms),
    detail: `By ${item.actor}${item.target ? `, about ${item.target}` : ''}`,
  }),
}
const SESSIONS: ListSpec<IdentitySession> = {
  title: 'Sessions',
  description: 'Browser sessions of the chosen person.',
  op: 'identity.sessions.list',
  row: (item) => ({
    id: item.handle,
    name: item.handle,
    state: item.revoked ? 'ended' : 'live',
    detail: `Signed in ${moment(item.created_at_ms)} with ${words(item.auth_methods)}, last seen ${moment(item.last_seen_at_ms)}`,
  }),
}
const API_KEYS: ListSpec<IdentityApiKey> = {
  title: 'API keys',
  description: 'Metadata only; a secret is never displayed.',
  op: 'identity.api_keys.list',
  row: (item) => ({
    id: item.key_id,
    name: item.key_id,
    state: item.revoked_at_ms ? 'revoked' : undefined,
    detail: `Created ${moment(item.created_at_ms)}, last used ${moment(item.last_used_at_ms)}, scopes: ${words(item.scopes)}`,
    actionable: !item.revoked_at_ms,
  }),
}
const REVOKE_KEY: RowAction = {
  label: 'Revoke',
  done: 'The key is revoked.',
  run: (id) => invokeIdentity('identity.api_keys.revoke', { key_id: id }),
}

export const ServiceAccountRecords = (): ReactNode => <RecordList spec={SERVICE_ACCOUNTS} paged />
export const GroupRecords = (): ReactNode => <RecordList spec={GROUPS} />
export const RoleRecords = (): ReactNode => <RecordList spec={ROLES} />
export const ProviderRecords = (): ReactNode => <RecordList spec={PROVIDERS} />
export const AuditRecords = (): ReactNode => <RecordList spec={EVENTS} paged />

/** End every session of one person; arbora has no operation that ends a single one. */
function EndSessions({ userId }: { userId: string }) {
  const [outcome, setOutcome] = useState<string | null>(null)
  const end = async () => {
    const reply = await invokeIdentity('identity.users.force_logout', { user_id: userId })
    setOutcome(reply.kind === 'ready' ? 'This person is signed out everywhere.' : reply.message)
  }
  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          end().catch(() => undefined)
        }}
      >
        Sign out everywhere
      </Button>
      <p className="text-sm text-muted-foreground">Ends every device and all running agents.</p>
      {outcome && <p role="status">{outcome}</p>}
    </div>
  )
}

/** Sessions and API keys belong to one person, so the page asks for the person first. */
export function PersonRecords({ kind }: { kind: 'sessions' | 'api-keys' }) {
  const [draft, setDraft] = useState('')
  const [userId, setUserId] = useState('')
  const sessions = kind === 'sessions'
  return (
    <div className="space-y-3">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          setUserId(draft.trim())
        }}
      >
        <Input
          aria-label={`${sessions ? 'Session' : 'API key'} principal id`}
          placeholder="Principal id"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value)
          }}
        />
        <Button type="submit" disabled={!draft.trim()}>
          Load {kind}
        </Button>
      </form>
      {!userId && <p role="status">Enter a principal id to inspect its records.</p>}
      {userId && sessions && (
        <>
          <RecordList key={userId} spec={SESSIONS} userId={userId} />
          <EndSessions userId={userId} />
        </>
      )}
      {userId && !sessions && <RecordList key={userId} spec={API_KEYS} userId={userId} action={REVOKE_KEY} />}
    </div>
  )
}
