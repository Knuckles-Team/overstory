// spec: OVERSTORY-IDE-R001.1
import type { ShellBridge } from '@knuckles-team/arbora-ide/ide'

/**
 * The shell bridge of the browser: it declares only the capabilities a browser has. The system clipboard exists when
 * the browser exposes it; every native capability stays absent and the editor uses its declared fallback.
 */
export function browserShell(
  clipboard: Clipboard | undefined = typeof navigator === 'undefined' ? undefined : navigator.clipboard,
): ShellBridge {
  const bridge: ShellBridge = {
    capabilities: {
      keyRow: false,
      durableStore: false,
      biometric: false,
      voice: false,
      share: false,
      filePicker: false,
      clipboard: clipboard !== undefined,
    },
  }
  if (clipboard)
    bridge.clipboard = { readText: () => clipboard.readText(), writeText: (text) => clipboard.writeText(text) }
  return bridge
}
