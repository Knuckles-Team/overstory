import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { invokeIdentity, type IdentityOp, type IdentityReply } from '@/lib/arbora-api/identity'
import UserManagementView from './UserManagementView'
import TenantsPanel from './admin/TenantsPanel'
import BackupPanel from './admin/BackupPanel'
import IdentityPolicyPanel from './admin/IdentityPolicyPanel'
import {
  AuditRecords,
  GroupRecords,
  PersonRecords,
  ProviderRecords,
  RoleRecords,
  ServiceAccountRecords,
} from './admin/IdentityRecords'

function RoleGroupEditor({ kind }: { kind: 'role' | 'group' }) {
  const [id, setId] = useState('')
  const [name, setName] = useState('')
  const [entries, setEntries] = useState('')
  const [principalId, setPrincipalId] = useState('')
  const [change, setChange] = useState<'add' | 'remove'>('add')
  const [outcome, setOutcome] = useState<IdentityReply<unknown> | null>(null)
  const [busy, setBusy] = useState(false)
  const group = kind === 'group'
  const title = group ? 'Group' : 'Role'
  const upsert = async () => {
    setBusy(true)
    const values = entries
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
    const params = group ? { group_id: id, name, roles: values } : { role: id, scopes: values }
    setOutcome(await invokeIdentity(group ? 'identity.groups.upsert' : 'identity.roles.upsert', params))
    setBusy(false)
  }
  const membership = async () => {
    setBusy(true)
    const op: IdentityOp = group
      ? 'identity.groups.set_members'
      : change === 'add'
        ? 'identity.roles.assign'
        : 'identity.roles.remove'
    const params = group ? { group_id: id, [change]: [principalId] } : { user_id: principalId, role_id: id }
    setOutcome(await invokeIdentity(op, params))
    setBusy(false)
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title} administration</CardTitle>
        <CardDescription>Writes require administrator authority and fresh MFA.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-3">
          <Input
            aria-label={`${title} id`}
            placeholder={`${title} id`}
            value={id}
            onChange={(event) => {
              setId(event.target.value)
            }}
          />
          {group && (
            <Input
              aria-label="Group name"
              placeholder="Display name"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
              }}
            />
          )}
          <Input
            aria-label={group ? 'Group roles' : 'Role scopes'}
            placeholder={group ? 'Roles, comma separated' : 'Scopes, comma separated'}
            value={entries}
            onChange={(event) => {
              setEntries(event.target.value)
            }}
          />
        </div>
        <Button
          type="button"
          disabled={busy || !id.trim() || (group && !name.trim())}
          onClick={() => {
            void upsert()
          }}
        >
          Save {title.toLowerCase()}
        </Button>
        <div className="flex flex-wrap gap-2 border-t pt-3">
          <Input
            aria-label="Member principal id"
            className="max-w-xs"
            placeholder="Principal id"
            value={principalId}
            onChange={(event) => {
              setPrincipalId(event.target.value)
            }}
          />
          <select
            aria-label="Membership action"
            className="rounded border bg-background p-2"
            value={change}
            onChange={(event) => {
              setChange(event.target.value as 'add' | 'remove')
            }}
          >
            <option value="add">Add</option>
            <option value="remove">Remove</option>
          </select>
          <Button
            type="button"
            disabled={busy || !id.trim() || !principalId.trim()}
            onClick={() => {
              void membership()
            }}
          >
            Apply membership
          </Button>
        </div>
        {outcome && (
          <p role="status">
            {outcome.kind === 'ready' ? `${title} change confirmed. Refresh the list.` : outcome.message}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function MappingDryRun() {
  const [idpId, setIdpId] = useState('')
  const [claimsText, setClaimsText] = useState('{"groups":[]}')
  const [result, setResult] = useState<IdentityReply<{ roles: string[]; groups: string[]; scopes: string[] }> | null>(
    null,
  )
  const run = async () => {
    try {
      const claims = JSON.parse(claimsText) as unknown
      if (!claims || typeof claims !== 'object' || Array.isArray(claims)) throw new Error('Claims must be an object')
      if (
        !Object.values(claims).every(
          (value) => Array.isArray(value) && value.every((item) => typeof item === 'string'),
        )
      ) {
        throw new Error('Every claim must be a string array')
      }
      setResult(await invokeIdentity('identity.providers.mapping_dry_run', { provider_id: idpId, claims }))
    } catch {
      setResult({ kind: 'error', message: 'Enter a JSON object whose values are string arrays.' })
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Mapping rule dry run</CardTitle>
        <CardDescription>
          Preview the roles, groups and scopes a sample claim set would receive. This does not change an identity.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input
          aria-label="Identity provider id"
          placeholder="Identity provider id"
          value={idpId}
          onChange={(e) => {
            setIdpId(e.target.value)
          }}
        />
        <textarea
          aria-label="Sample claims JSON"
          className="w-full rounded border bg-background p-2 font-mono text-sm"
          rows={4}
          value={claimsText}
          onChange={(e) => {
            setClaimsText(e.target.value)
          }}
        />
        <Button
          type="button"
          disabled={!idpId.trim()}
          onClick={() => {
            void run()
          }}
        >
          Evaluate mapping
        </Button>
        {result?.kind !== 'ready' && result !== null && <p role="status">{result.message}</p>}
        {result?.kind === 'ready' && (
          <dl className="text-sm space-y-1">
            <dt>Roles</dt>
            <dd>{result.result.roles.join(', ') || 'None'}</dd>
            <dt>Groups</dt>
            <dd>{result.result.groups.join(', ') || 'None'}</dd>
            <dt>Scopes</dt>
            <dd>{result.result.scopes.join(', ') || 'None'}</dd>
          </dl>
        )}
      </CardContent>
    </Card>
  )
}

function IdentityProviderEditor() {
  const [idpId, setIdpId] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [kind, setKind] = useState<'oidc' | 'saml' | 'ldap' | 'scim'>('oidc')
  const [configJson, setConfigJson] = useState('{}')
  const [secretRef, setSecretRef] = useState('')
  const [outcome, setOutcome] = useState<IdentityReply<unknown> | null>(null)
  const save = async () => {
    try {
      const config = JSON.parse(configJson) as unknown
      if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Invalid configuration')
      setOutcome(
        await invokeIdentity('identity.providers.upsert', {
          provider_id: idpId.trim(),
          kind,
          display_name: displayName.trim(),
          enabled: false,
          config_json: configJson,
          jit_policy: 'deny',
          ...(secretRef.trim() ? { secret_ref: secretRef.trim() } : {}),
        }),
      )
    } catch {
      setOutcome({ kind: 'error', message: 'Configuration must be a JSON object.' })
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Configure identity provider</CardTitle>
        <CardDescription>
          Use a secret reference; do not paste credentials. New providers start disabled with just-in-time provisioning
          denied until mapping rules are reviewed.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <Input
            aria-label="Provider id"
            placeholder="Provider id"
            value={idpId}
            onChange={(event) => {
              setIdpId(event.target.value)
            }}
          />
          <Input
            aria-label="Provider display name"
            placeholder="Display name"
            value={displayName}
            onChange={(event) => {
              setDisplayName(event.target.value)
            }}
          />
        </div>
        <select
          aria-label="Provider kind"
          className="rounded border bg-background p-2"
          value={kind}
          onChange={(event) => {
            setKind(event.target.value as 'oidc' | 'saml' | 'ldap' | 'scim')
          }}
        >
          <option value="oidc">OIDC</option>
          <option value="saml">SAML</option>
          <option value="ldap">LDAP</option>
          <option value="scim">SCIM</option>
        </select>
        <Input
          aria-label="Provider secret reference"
          placeholder="Secret reference (optional)"
          value={secretRef}
          onChange={(event) => {
            setSecretRef(event.target.value)
          }}
        />
        <textarea
          aria-label="Provider configuration JSON"
          className="w-full rounded border bg-background p-2 font-mono text-sm"
          rows={5}
          value={configJson}
          onChange={(event) => {
            setConfigJson(event.target.value)
          }}
        />
        <Button
          type="button"
          disabled={!idpId.trim() || !displayName.trim()}
          onClick={() => {
            void save()
          }}
        >
          Save provider
        </Button>
        {outcome && (
          <p role="status">{outcome.kind === 'ready' ? 'Provider saved. Refresh the list.' : outcome.message}</p>
        )}
      </CardContent>
    </Card>
  )
}

interface ModeStatus {
  mode: string
  epoch?: number | null
  issuer_kid_current?: string | null
}
type LocalFallback = 'off' | 'break_glass' | 'full'

/** Mode-transition state + the request, kept out of the panel's render body. */
function useModeTransition() {
  const [state, setState] = useState<IdentityReply<ModeStatus> | null>(null)
  const [target, setTarget] = useState('')
  const [fallback, setFallback] = useState<LocalFallback>('break_glass')
  const [acknowledged, setAcknowledged] = useState(false)
  const [transition, setTransition] = useState<IdentityReply<unknown> | null>(null)

  useEffect(() => {
    let active = true
    void invokeIdentity<ModeStatus>('identity.mode.get').then((reply) => {
      if (active) setState(reply)
    })
    return () => {
      active = false
    }
  }, [])

  const submit = async () => {
    if (state?.kind !== 'ready') return
    const { epoch, issuer_kid_current: issuer } = state.result
    const params = {
      to: target,
      expected_epoch: epoch,
      issuer_kid: issuer,
      ...(target === 'external' ? { local_fallback: fallback } : {}),
    }
    const reply = await invokeIdentity('identity.mode.transition_step', params)
    setTransition(reply)
    if (reply.kind === 'ready') setState(await invokeIdentity<ModeStatus>('identity.mode.get'))
  }

  return { state, target, setTarget, fallback, setFallback, acknowledged, setAcknowledged, transition, submit }
}

function isTransitionDisabled(
  acknowledged: boolean,
  target: string,
  state: IdentityReply<ModeStatus> | null,
): boolean {
  if (!acknowledged || !target) return true
  if (state?.kind !== 'ready') return true
  // The change names the state it starts from; without it arbora refuses.
  const { mode, epoch, issuer_kid_current: issuer } = state.result
  return target === mode || epoch == null || !issuer
}

function ModePanel() {
  const mode = useModeTransition()
  return (
    <Card>
      <CardHeader>
        <CardTitle>Security mode</CardTitle>
        <CardDescription>
          Mode transitions require a fresh MFA administrator session. A successful transition revokes existing
          sessions.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {mode.state === null && <p role="status">Loading mode…</p>}
        {mode.state !== null && mode.state.kind !== 'ready' && <p role="status">{mode.state.message}</p>}
        {mode.state?.kind === 'ready' && (
          <p>
            Current mode: <strong>{mode.state.result.mode}</strong>
          </p>
        )}
        <label className="block text-sm" htmlFor="target-mode">
          Target mode
        </label>
        <select
          id="target-mode"
          className="rounded border bg-background p-2"
          value={mode.target}
          onChange={(e) => {
            mode.setTarget(e.target.value)
          }}
        >
          <option value="">Select a mode</option>
          <option value="local">Local</option>
          <option value="external">External</option>
        </select>
        {mode.target === 'external' && (
          <select
            aria-label="Local fallback"
            className="rounded border bg-background p-2"
            value={mode.fallback}
            onChange={(event) => {
              mode.setFallback(event.target.value as LocalFallback)
            }}
          >
            <option value="off">No local fallback</option>
            <option value="break_glass">Break glass only</option>
            <option value="full">Full local fallback</option>
          </select>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={mode.acknowledged}
            onChange={(event) => {
              mode.setAcknowledged(event.target.checked)
            }}
          />
          I understand this transition revokes current sessions.
        </label>
        <Button
          type="button"
          disabled={isTransitionDisabled(mode.acknowledged, mode.target, mode.state)}
          onClick={() => {
            void mode.submit()
          }}
        >
          Request transition
        </Button>
        {mode.transition && (
          <p role="status">
            {mode.transition.kind === 'ready' ? 'Transition completed. Sign in again.' : mode.transition.message}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function AuditPanel() {
  const [verified, setVerified] = useState<IdentityReply<unknown> | null>(null)
  const [exported, setExported] = useState<IdentityReply<unknown> | null>(null)
  const verify = async () => {
    setVerified(await invokeIdentity('identity.audit.verify'))
  }
  const exportPage = async () => {
    const result = await invokeIdentity('identity.audit.export', { from: 0, to: Date.now(), limit: 500 })
    setExported(result)
    if (result.kind !== 'ready') return
    const url = URL.createObjectURL(new Blob([JSON.stringify(result.result, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'identity-audit-page.json'
    link.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="space-y-4">
      <AuditRecords />
      <Card>
        <CardHeader>
          <CardTitle>Audit integrity and export</CardTitle>
          <CardDescription>Verify the chain or export a bounded page with its continuation cursor.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void verify()
              }}
            >
              Verify audit chain
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void exportPage()
              }}
            >
              Export first audit page
            </Button>
          </div>
          {verified && <p role="status">{verified.kind === 'ready' ? 'Audit chain verified.' : verified.message}</p>}
          {exported && exported.kind !== 'ready' && <p role="status">{exported.message}</p>}
        </CardContent>
      </Card>
    </div>
  )
}

export default function AdminView() {
  return (
    <div className="space-y-6" data-testid="admin-view">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShieldCheck className="size-6" />
          Admin Console
        </h1>
        <p className="text-sm text-muted-foreground">Arbora identity, security and engine administration.</p>
      </div>
      <Tabs defaultValue="users">
        <TabsList className="flex h-auto flex-wrap justify-start">
          {[
            'users',
            'service-accounts',
            'groups',
            'roles',
            'idps',
            'sessions',
            'api-keys',
            'audit',
            'security-mode',
            'policy',
            'tenants',
            'backup',
          ].map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {tab.replaceAll('-', ' ')}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="users">
          <UserManagementView />
        </TabsContent>
        <TabsContent value="service-accounts">
          <ServiceAccountRecords />
        </TabsContent>
        <TabsContent value="groups" className="space-y-4">
          <GroupRecords />
          <RoleGroupEditor kind="group" />
        </TabsContent>
        <TabsContent value="roles" className="space-y-4">
          <RoleRecords />
          <RoleGroupEditor kind="role" />
        </TabsContent>
        <TabsContent value="idps" className="space-y-4">
          <ProviderRecords />
          <IdentityProviderEditor />
          <MappingDryRun />
        </TabsContent>
        <TabsContent value="sessions">
          <PersonRecords kind="sessions" />
        </TabsContent>
        <TabsContent value="api-keys">
          <PersonRecords kind="api-keys" />
        </TabsContent>
        <TabsContent value="audit">
          <AuditPanel />
        </TabsContent>
        <TabsContent value="security-mode" className="space-y-4">
          <ModePanel />
        </TabsContent>
        <TabsContent value="policy">
          <IdentityPolicyPanel />
        </TabsContent>
        <TabsContent value="tenants">
          <TenantsPanel />
        </TabsContent>
        <TabsContent value="backup">
          <BackupPanel />
        </TabsContent>
      </Tabs>
    </div>
  )
}
