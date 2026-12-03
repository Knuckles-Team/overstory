/**
 * Remote editor compatibility through `workbench.compatibility.get` and `workbench.extensions.admit`
 * (OVERSTORY-APPS-R001.4, OVERSTORY-APPS-R034). Arbora hosts the workbench and admits extensions.
 * The browser installs no editor. The manifest is scoped to one workspace and session, and no
 * credential rides in it.
 */
import { z } from 'zod'
import { callServed, type ServedReply } from '@/lib/arbora-api/served'

export const COMPATIBILITY_OP = 'workbench.compatibility.get'
export const ADMIT_OP = 'workbench.extensions.admit'

const extensionSchema = z
  .object({
    extension_id: z.string().min(1).max(256),
    version_range: z.string().min(1).max(128),
    capabilities: z.array(z.string()).default([]),
  })
  .strict()

export const editorCompatibilityManifestSchema = z
  .object({
    schema_version: z.literal(1),
    editor_protocol: z.string().min(1).max(64),
    editor_version: z.string().min(1).max(64),
    extensions: z.array(extensionSchema).default([]),
    keybinding_profiles: z.array(z.string()).default([]),
    workspace_id: z.string().min(1).max(256),
    session_id: z.string().min(1).max(256),
    focus_rules: z.array(z.string()).default([]),
    reserved_shortcuts: z.array(z.string()).default([]),
  })
  .strict()
export type EditorCompatibilityManifest = z.infer<typeof editorCompatibilityManifestSchema>

const manifestReply = z.object({ value: editorCompatibilityManifestSchema }).strict()
const admissionReply = z
  .object({
    value: z
      .object({
        schema_version: z.literal(1),
        extension_id: z.string(),
        version: z.string(),
        outcome: z.enum(['admitted', 'refused']),
      })
      .strict(),
  })
  .strict()

export interface WorkbenchScope {
  workspaceId: string
  sessionId: string
}

/** The refusal codes the host answers, each with the words a person reads. */
export const WORKBENCH_REFUSALS: Record<string, string> = {
  WORKBENCH_PROTOCOL_INCOMPATIBLE: 'The editor protocol is not supported by this workbench.',
  WORKBENCH_EXTENSION_INCOMPATIBLE: 'This extension or version is not supported by this workbench.',
  WORKBENCH_WORKSPACE_FORBIDDEN: 'You may not use this workspace.',
}

/** Read the manifest. A reply for another workspace or session is never used. */
export async function readEditorCompatibility(
  scope: WorkbenchScope,
  signal?: AbortSignal,
): Promise<ServedReply<EditorCompatibilityManifest>> {
  const reply = await callServed(
    COMPATIBILITY_OP,
    { workspace_id: scope.workspaceId, session_id: scope.sessionId },
    manifestReply,
    { signal },
  )
  if (reply.kind !== 'ready') return reply
  const manifest = reply.result.value
  if (manifest.workspace_id !== scope.workspaceId || manifest.session_id !== scope.sessionId)
    return { kind: 'error', code: 'SCOPE_MISMATCH' }
  return { kind: 'ready', result: manifest }
}

export type ExtensionVerdict =
  | { extensionId: string; version: string; outcome: 'admitted' | 'refused' }
  | { extensionId: string; version: string; outcome: 'rejected'; code: string }

/** Ask the host to admit one extension version under the manifest's editor protocol. */
export async function admitExtension(
  scope: WorkbenchScope,
  manifest: EditorCompatibilityManifest,
  extensionId: string,
  version: string,
  signal?: AbortSignal,
): Promise<ExtensionVerdict> {
  const reply = await callServed(
    ADMIT_OP,
    {
      workspace_id: scope.workspaceId,
      session_id: scope.sessionId,
      extension_id: extensionId,
      version,
      editor_protocol: manifest.editor_protocol,
    },
    admissionReply,
    { signal },
  )
  if (reply.kind === 'ready') return { extensionId, version, outcome: reply.result.value.outcome }
  return { extensionId, version, outcome: 'rejected', code: reply.code }
}

/** What a workbench session is bound to. It holds versions and verdicts, never a credential. */
export interface EditorEvidence {
  editorProtocol: string
  editorVersion: string
  manifestVersion: number
  keybindingProfiles: readonly string[]
  workspaceId: string
  sessionId: string
  verdicts: readonly ExtensionVerdict[]
}

export const editorEvidence = (
  manifest: EditorCompatibilityManifest,
  verdicts: readonly ExtensionVerdict[],
): EditorEvidence => ({
  editorProtocol: manifest.editor_protocol,
  editorVersion: manifest.editor_version,
  manifestVersion: manifest.schema_version,
  keybindingProfiles: manifest.keybinding_profiles,
  workspaceId: manifest.workspace_id,
  sessionId: manifest.session_id,
  verdicts,
})
