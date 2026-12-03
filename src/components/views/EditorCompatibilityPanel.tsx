import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ServedState } from '@/components/served/ServedState'
import {
  admitExtension,
  editorEvidence,
  readEditorCompatibility,
  WORKBENCH_REFUSALS,
  type EditorCompatibilityManifest,
  type ExtensionVerdict,
  type WorkbenchScope,
} from '@/lib/editor-compat'

const verdictText = (verdict: ExtensionVerdict) =>
  verdict.outcome === 'rejected' ? (WORKBENCH_REFUSALS[verdict.code] ?? `refused (${verdict.code})`) : verdict.outcome

function ExtensionCheck({ scope, manifest }: { scope: WorkbenchScope; manifest: EditorCompatibilityManifest }) {
  const [draft, setDraft] = useState({ id: '', version: '' })
  const [verdicts, setVerdicts] = useState<ExtensionVerdict[]>([])
  const evidence = editorEvidence(manifest, verdicts)
  return (
    <div className="text-xs text-muted-foreground" data-testid="editor-evidence">
      <p>
        {evidence.editorProtocol} {evidence.editorVersion}, manifest {evidence.manifestVersion}, keybinding profiles:{' '}
        {evidence.keybindingProfiles.join(', ') || 'none'}
      </p>
      <p>
        Declared extensions:{' '}
        {manifest.extensions.map((e) => `${e.extension_id} ${e.version_range}`).join(', ') || 'none'}
      </p>
      <form
        className="mt-1 flex gap-1"
        onSubmit={(event) => {
          event.preventDefault()
          void admitExtension(scope, manifest, draft.id, draft.version).then((verdict) => {
            setVerdicts((all) => [...all, verdict])
          })
        }}
      >
        <Input
          aria-label="Extension id"
          className="h-7 w-40"
          value={draft.id}
          onChange={(e) => {
            setDraft({ ...draft, id: e.target.value })
          }}
        />
        <Input
          aria-label="Extension version"
          className="h-7 w-24"
          value={draft.version}
          onChange={(e) => {
            setDraft({ ...draft, version: e.target.value })
          }}
        />
        <Button type="submit" size="sm" variant="outline" disabled={draft.id === '' || draft.version === ''}>
          Check
        </Button>
      </form>
      <ul aria-label="Extension verdicts">
        {evidence.verdicts.map((v, index) => (
          <li key={`${v.extensionId}-${String(index)}`}>
            {v.extensionId} {v.version}: {verdictText(v)}
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * What the hosted workbench supports (OVERSTORY-APPS-R001.4). The manifest names the editor
 * protocol, the extensions and the keybinding profiles. The host admits or refuses each extension
 * version a person checks, and a refusal is shown in words. The panel says so when the host names
 * no workspace.
 */
export function EditorCompatibilityPanel({ scope }: { scope: WorkbenchScope | null }) {
  const read = useQuery({
    queryKey: ['editor-compat', scope?.workspaceId, scope?.sessionId],
    enabled: scope !== null,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => (scope ? readEditorCompatibility(scope, signal) : Promise.reject(new Error('no scope'))),
  })
  if (scope === null)
    return (
      <p className="text-xs text-muted-foreground">
        Editor compatibility is unavailable: the host names no workspace and session.
      </p>
    )
  if (!read.data) return <p className="text-xs text-muted-foreground">Reading editor compatibility.</p>
  if (read.data.kind === 'ready') return <ExtensionCheck scope={scope} manifest={read.data.result} />
  const words =
    read.data.kind === 'error' || read.data.kind === 'denied' ? WORKBENCH_REFUSALS[read.data.code] : undefined
  return words ? (
    <p className="text-xs text-destructive">{words}</p>
  ) : (
    <ServedState reply={read.data} what="Editor compatibility" />
  )
}
