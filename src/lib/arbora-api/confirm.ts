/**
 * The person's word before arbora changes something (OVERSTORY-API-R011.7).
 *
 * Arbora holds a change until the person has seen its plan. `invoke` asks here, and the one
 * dialog of the page (`ConfirmDialog`) answers. Without a dialog nobody can answer, so
 * nothing is asked and the caller gets arbora's refusal.
 */

export interface ConfirmRequest {
  op: string
  params: Record<string, unknown>
}

export interface OpenRequest extends ConfirmRequest {
  id: number
  answer: (yes: boolean) => void
}

let open: readonly OpenRequest[] = []
let next = 0
const listeners = new Set<() => void>()

function publish(requests: readonly OpenRequest[]) {
  open = requests
  for (const listener of listeners) listener()
}

/** What the dialog shows now: the oldest request that has no answer yet. */
export function currentRequest(): OpenRequest | null {
  return open[0] ?? null
}

/** Register the dialog. When it goes away, every open request counts as cancelled. */
export function onRequest(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) for (const request of [...open]) request.answer(false)
  }
}

export function canAsk(): boolean {
  return listeners.size > 0
}

/** `true` only after the person confirmed exactly this request. */
export function askPerson(request: ConfirmRequest, signal?: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(false)
      return
    }
    const id = next++
    const answer = (yes: boolean) => {
      signal?.removeEventListener('abort', cancel)
      publish(open.filter((each) => each.id !== id))
      resolve(yes)
    }
    const cancel = () => {
      answer(false)
    }
    signal?.addEventListener('abort', cancel)
    publish([...open, { ...request, id, answer }])
  })
}
