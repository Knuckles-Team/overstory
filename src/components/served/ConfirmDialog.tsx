import { useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { currentRequest, onRequest } from '@/lib/arbora-api/confirm'
import { changeWords, shownValues } from '@/lib/arbora-api/confirm-words'

/**
 * The one question before arbora changes something (OVERSTORY-API-R011.7). Closing it in any
 * way is a no. The view behind it stays as it is, so nothing that was typed is lost.
 */
export function ConfirmDialog() {
  const request = useSyncExternalStore(onRequest, currentRequest)
  if (!request) return null
  const values = shownValues(request.params)
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) request.answer(false)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm this change</DialogTitle>
          <DialogDescription>{changeWords(request.op, request.params)}</DialogDescription>
        </DialogHeader>
        {values.length > 0 && (
          <dl className="max-h-64 overflow-y-auto text-sm">
            {values.map(({ name, value }) => (
              <div key={name} className="flex gap-2 py-1">
                <dt className="text-muted-foreground shrink-0">{name}</dt>
                <dd className="min-w-0 break-words whitespace-pre-wrap">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              request.answer(false)
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={() => {
              request.answer(true)
            }}
          >
            Confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
