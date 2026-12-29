/**
 * A paged served read: the rows so far, "Load more" while the server has another
 * page, and each refusal as its own state.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ServedState } from '@/components/served/ServedState'
import { Button } from '@/components/ui/button'
import type { ServedReply } from '@/lib/arbora-api/served'

export interface Page<T> {
  rows: T[]
  next: string | null
}
export type Load<T> = (cursor: string | null, signal?: AbortSignal) => Promise<ServedReply<Page<T>>>

export function PagedList<T>({ load, what, row }: { load: Load<T>; what: string; row: (entry: T) => ReactNode }) {
  const [reply, setReply] = useState<ServedReply<Page<T>> | null>(null)

  useEffect(() => {
    const request = new AbortController()
    void load(null, request.signal).then(
      (next) => {
        if (!request.signal.aborted) setReply(next)
      },
      () => undefined,
    )
    return () => {
      request.abort()
    }
  }, [load])

  if (reply === null) return <p className="py-4 text-center text-muted-foreground">Loading...</p>
  if (reply.kind !== 'ready') return <ServedState reply={reply} what={what} />
  const { rows, next } = reply.result
  if (rows.length === 0) return <p className="py-4 text-center text-muted-foreground">Nothing found.</p>

  const more = async (cursor: string) => {
    const page = await load(cursor)
    if (page.kind !== 'ready') {
      toast.error(`More of ${what} could not be read.`)
      return
    }
    setReply({ kind: 'ready', result: { rows: [...rows, ...page.result.rows], next: page.result.next } })
  }

  return (
    <div className="space-y-2">
      <ul className="space-y-2">{rows.map(row)}</ul>
      {next !== null && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void more(next)
          }}
        >
          Load more
        </Button>
      )}
    </div>
  )
}
