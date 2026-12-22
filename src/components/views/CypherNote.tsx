import { AlertTriangle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { CypherRewrite } from '@/lib/atlas/adapters/property-graph-query'

/** A Cypher text a person kept: what it is, and its UQL text when there is one. */
export function CypherNote({ note, uql, onUse }: CypherRewrite & { onUse: (text: string) => void }) {
  return (
    <div role="note" className="space-y-2 rounded-md border border-amber-500/50 p-3 text-sm">
      <p className="flex items-center gap-2">
        <AlertTriangle className="size-4 shrink-0" />
        {note}
      </p>
      {uql && (
        <>
          <pre className="whitespace-pre-wrap break-words font-mono text-xs">{uql}</pre>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              onUse(uql)
            }}
          >
            Use this UQL text
          </Button>
        </>
      )}
    </div>
  )
}
