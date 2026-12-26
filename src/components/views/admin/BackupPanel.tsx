/** @file BackupPanel.tsx Start a backup. Arbora has no list of backups, so the page shows its own last result. */
import { useState } from 'react'
import { Archive } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { startBackup, type BackupReceipt } from '@/lib/arbora-api/engine-admin'
import { ArboraApiError } from '@/lib/arbora-api/invoke'

export default function BackupPanel() {
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState<BackupReceipt | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const start = async () => {
    setBusy(true)
    setFailure(null)
    try {
      setReceipt(await startBackup(label.trim()))
    } catch (error) {
      const code = error instanceof ArboraApiError ? ` (${error.code})` : ''
      setFailure(`No backup was started${code}.`)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card data-testid="admin-backup-panel">
      <CardHeader>
        <CardTitle>Backup</CardTitle>
        <CardDescription>
          Start a backup of the engine. This page shows the backup that you started here; a list of older backups is
          not offered yet.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            void start()
          }}
        >
          <Input
            aria-label="Backup label"
            placeholder="A name for this backup"
            value={label}
            onChange={(event) => {
              setLabel(event.target.value)
            }}
          />
          <Button type="submit" disabled={busy || !label.trim()}>
            <Archive className="mr-2 size-4" aria-hidden /> Start backup
          </Button>
        </form>
        {receipt && (
          <p role="status">
            Backup <code>{receipt.backup_id}</code>: {receipt.status}
          </p>
        )}
        {failure && <p role="alert">{failure}</p>}
      </CardContent>
    </Card>
  )
}
