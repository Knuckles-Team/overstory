/**
 * @file UserManagementView.tsx
 * @description Your own identity (`GET /auth/session`) and the user roster: search,
 * create, give and take roles, and act on users and service accounts through the
 * identity operations. The server alone decides who may do what.
 */

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { RefreshCw, ShieldCheck, ShieldX, UserCog, Users } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { StatusMessage } from '@/components/ui/status-message'
import { useIdentity } from '@/lib/auth'
import {
  invokeIdentity,
  type IdentityPage,
  type IdentityReply,
  type IdentityUser,
  type IdentityOp,
} from '@/lib/arbora-api/identity'

function IdentityCard() {
  const { identity, loading } = useIdentity()
  const claims = identity.raw
  const isAdmin = identity.role === 'admin'

  if (loading) {
    return (
      <Card data-testid="user-mgmt-self">
        <CardContent className="pt-6">
          <StatusMessage status="loading" label="Loading your identity…" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card data-testid="user-mgmt-self">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <UserCog className="size-4" />
          You
        </CardTitle>
        <CardDescription>Your own signed-in identity, as the server resolved it.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {identity.needsSignIn ? (
          <p className="text-[color:var(--status-warning)]">
            Your session has expired or was never established.{' '}
            <a href="/" className="underline">
              Sign in
            </a>{' '}
            to see your live identity.
          </p>
        ) : null}
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-muted-foreground">Principal id</dt>
          <dd className="font-mono" data-testid="user-mgmt-self-id">
            {identity.userKey}
          </dd>
          <dt className="text-muted-foreground">Tenant</dt>
          <dd className="font-mono" data-testid="user-mgmt-self-tenant">
            {claims?.tenant ?? '—'}
          </dd>
          <dt className="text-muted-foreground">Admin</dt>
          <dd data-testid="user-mgmt-self-admin">
            {isAdmin ? (
              <Badge variant="default" className="gap-1">
                <ShieldCheck className="size-3" /> Yes
              </Badge>
            ) : (
              <Badge variant="outline" className="gap-1">
                <ShieldX className="size-3" /> No
              </Badge>
            )}
          </dd>
        </dl>
        <div>
          <p className="text-muted-foreground text-xs mb-1">Roles / scopes</p>
          <div className="flex flex-wrap gap-1" data-testid="user-mgmt-self-roles">
            <Badge variant="secondary">{identity.role}</Badge>
            {(claims?.roles ?? [])
              .filter((r) => r !== identity.role)
              .map((r) => (
                <Badge key={r} variant="outline">
                  {r}
                </Badge>
              ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

const USER_ACTIONS: readonly { label: string; op: IdentityOp }[] = [
  { label: 'Disable', op: 'identity.users.disable' },
  { label: 'Enable', op: 'identity.users.enable' },
  { label: 'Unlock', op: 'identity.users.unlock' },
  { label: 'Sign out everywhere', op: 'identity.users.force_logout' },
  { label: 'Deprovision', op: 'identity.users.deprovision' },
]

function UserRow({
  user,
  onAction,
  busy,
}: {
  user: IdentityUser
  onAction: (op: IdentityOp, params: Record<string, string>) => void
  busy: boolean
}) {
  const [role, setRole] = useState('')
  return (
    <li className="rounded-md border p-3 space-y-2" data-testid="identity-user-row">
      <div className="flex flex-wrap items-center gap-2">
        <strong>{user.username}</strong>
        <span className="font-mono text-xs text-muted-foreground">{user.principal_id}</span>
        <Badge variant="outline">{user.status}</Badge>
        <Badge variant="secondary">{user.kind}</Badge>
      </div>
      <div className="flex flex-wrap gap-1" aria-label={`Roles for ${user.username}`}>
        {user.roles.map((role) => (
          <Badge key={role} variant="outline" className="gap-1">
            {role}
            <button
              type="button"
              aria-label={`Remove ${role} from ${user.username}`}
              className="ml-1 opacity-60 hover:opacity-100"
              disabled={busy}
              onClick={() => {
                onAction('identity.roles.remove', { user_id: user.principal_id, role_id: role })
              }}
            >
              ×
            </button>
          </Badge>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          onAction('identity.roles.assign', { user_id: user.principal_id, role_id: role.trim() })
          setRole('')
        }}
      >
        <Input
          aria-label={`Role for ${user.username}`}
          placeholder="Role id"
          className="h-8 max-w-48"
          value={role}
          onChange={(event) => {
            setRole(event.target.value)
          }}
        />
        <Button type="submit" size="sm" variant="outline" disabled={busy || !role.trim()}>
          Add role
        </Button>
      </form>
      <div className="flex flex-wrap gap-2">
        {USER_ACTIONS.map(({ label, op }) => (
          <Button
            key={op}
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => {
              onAction(op, { user_id: user.principal_id })
            }}
          >
            {label}
          </Button>
        ))}
      </div>
    </li>
  )
}

type UserRosterReply = IdentityReply<IdentityPage<IdentityUser>> | null

/** All user-roster state + mutations, kept out of the section's render body. */
function useUserRoster() {
  const { identity, loading: identityLoading } = useIdentity()
  const [username, setUsername] = useState('')
  const [newKind, setNewKind] = useState<'human' | 'service'>('human')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeQuery, setActiveQuery] = useState('')
  const [users, setUsers] = useState<UserRosterReply>(null)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    setBusy(true)
    setActiveQuery('')
    setUsers(await invokeIdentity<IdentityPage<IdentityUser>>('identity.users.list', { limit: 50 }))
    setBusy(false)
  }, [])

  const search = useCallback(async () => {
    const query = searchQuery.trim()
    if (!query) return refresh()
    setBusy(true)
    setActiveQuery(query)
    setUsers(await invokeIdentity<IdentityPage<IdentityUser>>('identity.users.list', { query, limit: 50 }))
    setBusy(false)
  }, [searchQuery, refresh])

  const appendPage = (current: Extract<UserRosterReply, { kind: 'ready' }>, next: IdentityPage<IdentityUser>) => ({
    kind: 'ready' as const,
    result: { items: [...current.result.items, ...next.items], next_cursor: next.next_cursor },
  })

  const loadMore = useCallback(async () => {
    if (users?.kind !== 'ready' || !users.result.next_cursor) return
    setBusy(true)
    const next = await invokeIdentity<IdentityPage<IdentityUser>>('identity.users.list', {
      cursor: users.result.next_cursor,
      limit: 50,
      ...(activeQuery ? { query: activeQuery } : {}),
    })
    if (next.kind === 'ready') setUsers(appendPage(users, next.result))
    else toast.error(next.message)
    setBusy(false)
  }, [users, activeQuery])

  useEffect(() => {
    if (!identityLoading && !identity.needsSignIn) void refresh()
  }, [identityLoading, identity.needsSignIn, refresh])

  const create = useCallback(async () => {
    if (!username.trim()) return
    setBusy(true)
    const result = await invokeIdentity(
      newKind === 'service' ? 'identity.service_accounts.create' : 'identity.users.create',
      { username: username.trim() },
    )
    if (result.kind === 'ready') {
      toast.success('User created.')
      setUsername('')
      void refresh()
    } else {
      toast.error(result.message)
      setBusy(false)
    }
  }, [username, newKind, refresh])

  const act = useCallback(
    async (op: IdentityOp, params: Record<string, string>) => {
      setBusy(true)
      const result = await invokeIdentity(op, params)
      if (result.kind === 'ready') {
        toast.success('Identity action completed.')
        void refresh()
      } else {
        toast.error(result.message)
        setBusy(false)
      }
    },
    [refresh],
  )

  return {
    needsSignIn: identity.needsSignIn,
    username,
    setUsername,
    newKind,
    setNewKind,
    searchQuery,
    setSearchQuery,
    users,
    busy,
    refresh,
    search,
    loadMore,
    create,
    act,
  }
}

function UserRosterListBody({
  users,
  busy,
  onAction,
}: {
  users: UserRosterReply
  busy: boolean
  onAction: (op: IdentityOp, params: Record<string, string>) => void
}) {
  if (users === null) return <p role="status">Loading users…</p>
  if (users.kind !== 'ready') {
    return (
      <p role="status" data-testid={`users-${users.kind}`}>
        {users.message}
      </p>
    )
  }
  if (users.result.items.length === 0) {
    return <p role="status">No users matched this search.</p>
  }
  return (
    <ul className="space-y-2">
      {users.result.items.map((user) => (
        <UserRow key={user.principal_id} user={user} busy={busy} onAction={onAction} />
      ))}
    </ul>
  )
}

function UserCreateForm({
  username,
  setUsername,
  newKind,
  setNewKind,
  busy,
  onCreate,
}: {
  username: string
  setUsername: (v: string) => void
  newKind: 'human' | 'service'
  setNewKind: (v: 'human' | 'service') => void
  busy: boolean
  onCreate: () => void
}) {
  return (
    <form
      className="flex gap-2 border-t pt-4"
      onSubmit={(event) => {
        event.preventDefault()
        onCreate()
      }}
    >
      <Input
        aria-label="New username"
        placeholder="New username"
        value={username}
        onChange={(e) => {
          setUsername(e.target.value)
        }}
      />
      <select
        aria-label="New identity kind"
        className="rounded border bg-background p-2"
        value={newKind}
        onChange={(event) => {
          setNewKind(event.target.value as 'human' | 'service')
        }}
      >
        <option value="human">Human</option>
        <option value="service">Service account</option>
      </select>
      <Button type="submit" disabled={busy || !username.trim()}>
        Create {newKind === 'service' ? 'service account' : 'user'}
      </Button>
    </form>
  )
}

/** The server alone decides roles, scopes, and whether a fresh MFA session is required. */
function UserRosterSection() {
  const roster = useUserRoster()

  if (roster.needsSignIn) {
    return (
      <Card data-testid="user-mgmt-roster">
        <CardHeader>
          <CardTitle className="text-base">User roster</CardTitle>
        </CardHeader>
        <CardContent>
          <p role="status">Sign in to view the user roster.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card data-testid="user-mgmt-roster">
      <CardHeader>
        <CardTitle className="text-base">User roster</CardTitle>
        <CardDescription>
          Changes need an administrator and a fresh second factor. Sign out everywhere ends every device and all
          running agents.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            void roster.search()
          }}
        >
          <Input
            aria-label="Search users"
            placeholder="Search users"
            value={roster.searchQuery}
            onChange={(event) => {
              roster.setSearchQuery(event.target.value)
            }}
          />
          <Button type="submit" disabled={roster.busy || !roster.searchQuery.trim()}>
            Search
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={roster.busy}
            onClick={() => {
              void roster.refresh()
            }}
            aria-label="Refresh users"
          >
            <RefreshCw className="size-4" />
          </Button>
        </form>
        <UserRosterListBody
          users={roster.users}
          busy={roster.busy}
          onAction={(op, params) => {
            void roster.act(op, params)
          }}
        />
        {roster.users?.kind === 'ready' && roster.users.result.next_cursor ? (
          <Button
            type="button"
            variant="outline"
            disabled={roster.busy}
            onClick={() => {
              void roster.loadMore()
            }}
          >
            Load more users
          </Button>
        ) : null}
        <UserCreateForm
          username={roster.username}
          setUsername={roster.setUsername}
          newKind={roster.newKind}
          setNewKind={roster.setNewKind}
          busy={roster.busy}
          onCreate={() => {
            void roster.create()
          }}
        />
      </CardContent>
    </Card>
  )
}

export default function UserManagementView() {
  return (
    <div className="space-y-6" data-testid="user-management-view">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Users className="size-6" />
          User Management
        </h1>
        <p className="text-muted-foreground text-sm">
          Your own identity, and the people and service accounts with their roles.
        </p>
      </div>

      <IdentityCard />
      <UserRosterSection />
    </div>
  )
}
