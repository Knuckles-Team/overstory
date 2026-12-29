/**
 * The settings of the deployment, read only: each setting with its value, its
 * default and what it does, as `ops.config` serves it. Settings are changed on
 * the host. A value Arbora hides is shown as "hidden", never as empty
 * (OVERSTORY-API-R012.8).
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { RefreshCw, Search, Settings as SettingsIcon } from 'lucide-react'
import { toast } from 'sonner'
import { ServedState } from '@/components/served/ServedState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { readSettings, type Setting, type Settings } from '@/lib/arbora-api/settings'
import type { ServedReply } from '@/lib/arbora-api/served'

const HIDDEN = '***'

/** The value with every hidden part named, so it never reads as empty. */
function revealable(value: unknown): unknown {
  if (value === HIDDEN) return 'hidden'
  if (Array.isArray(value)) return value.map(revealable)
  if (value !== null && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, revealable(entry)]))
  return value
}

function display(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'not set'
  const shown = revealable(value)
  return typeof shown === 'string' ? shown : JSON.stringify(shown)
}

function SettingRow({ setting }: { setting: Setting }) {
  return (
    <li className="py-3" data-testid={`setting-${setting.key}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm text-foreground">{setting.key}</span>
        {setting.secret && <Badge variant="outline">secret</Badge>}
        {setting.restart_required && <Badge variant="outline">restart to apply</Badge>}
        {setting.set_on_host && <Badge variant="secondary">set on the host</Badge>}
      </div>
      {setting.description && <p className="text-xs text-muted-foreground">{setting.description}</p>}
      <p className="mt-1 text-sm break-all">
        <span className="text-muted-foreground">Value: </span>
        {display(setting.current)}
      </p>
      <p className="text-xs text-muted-foreground break-all">Default: {display(setting.default)}</p>
    </li>
  )
}

/** Settings by section; a setting no section names is listed under "Other". */
function sections({ settings, groups }: Settings, search: string): [string, Setting[]][] {
  const query = search.trim().toLowerCase()
  const named = new Map(Object.entries(groups).flatMap(([name, keys]) => keys.map((key) => [key, name] as const)))
  const found = new Map<string, Setting[]>()
  for (const setting of settings) {
    const text = `${setting.key} ${setting.description ?? ''}`.toLowerCase()
    if (query !== '' && !text.includes(query)) continue
    const name = named.get(setting.key) ?? 'Other'
    found.set(name, [...(found.get(name) ?? []), setting])
  }
  return [...found].sort(([a], [b]) => (a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b)))
}

async function reloadWorkers(): Promise<void> {
  try {
    const response = await fetch('/api/enhanced/reload', { method: 'POST' })
    if (response.ok) toast.success('Background workers reloaded')
    else toast.error('Reload trigger failed')
  } catch {
    toast.error('Network error during reload trigger')
  }
}

export default function ConfigurationView() {
  const [reply, setReply] = useState<ServedReply<Settings> | null>(null)
  const [search, setSearch] = useState('')
  const [revision, setRevision] = useState(0)

  const load = useCallback(async (signal: AbortSignal) => {
    const next = await readSettings(signal)
    if (!signal.aborted) setReply(next)
  }, [])

  useEffect(() => {
    const request = new AbortController()
    void load(request.signal).catch(() => undefined)
    return () => {
      request.abort()
    }
  }, [load, revision])

  const shown = useMemo(() => (reply?.kind === 'ready' ? sections(reply.result, search) : []), [reply, search])

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <SettingsIcon className="size-6 text-primary" />
            Settings
          </h2>
          <p className="text-sm text-muted-foreground">
            What this deployment runs with. Settings are changed on the host.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setRevision((current) => current + 1)
            }}
          >
            <RefreshCw className="size-4" /> Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void reloadWorkers()
            }}
          >
            Reload Engine
          </Button>
        </div>
      </div>
      {reply === null && <p className="text-center text-muted-foreground py-8">Loading...</p>}
      {reply !== null && reply.kind !== 'ready' && <ServedState reply={reply} what="The settings" />}
      {reply?.kind === 'ready' && (
        <>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <Input
              aria-label="Search settings"
              className="pl-9"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
              }}
            />
          </div>
          {shown.length === 0 && <p className="text-center text-muted-foreground py-8">No setting matches.</p>}
          {shown.map(([name, settings]) => (
            <Card key={name}>
              <CardHeader>
                <CardTitle className="text-base">{name}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border">
                  {settings.map((setting) => (
                    <SettingRow key={setting.key} setting={setting} />
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </>
      )}
    </div>
  )
}
