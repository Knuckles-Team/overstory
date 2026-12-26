/**
 * @file TableExplorerView.tsx
 * @description The SQL catalog: a schema tree drives the selected table, which feeds the column
 * statistics and a "try it" search that compares vector, lexical and fused results. All of it
 * reads through `query.sql` (OVERSTORY-API-R012.15).
 */
import { useState } from 'react'
import { Database, Table2 } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import SchemaTree from '@/components/table-explorer/SchemaTree'
import ColumnDetailPanel from '@/components/table-explorer/ColumnDetailPanel'
import TryItPanel from '@/components/table-explorer/TryItPanel'
import type { CatalogRelation, RelationRef } from '@/components/table-explorer/types'

type DetailTab = 'columns' | 'try-it'

function relationRef(relation: CatalogRelation): RelationRef {
  return { schema: relation.schema, table: relation.name }
}

function DetailPanes({ relation }: { relation: CatalogRelation }) {
  const [tab, setTab] = useState<DetailTab>('columns')
  const [selectedColumn, setSelectedColumn] = useState<string | null>(null)

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        setTab(value as DetailTab)
      }}
    >
      <TabsList>
        <TabsTrigger value="columns">Columns</TabsTrigger>
        <TabsTrigger value="try-it" disabled={!selectedColumn}>
          Try it
        </TabsTrigger>
      </TabsList>
      <TabsContent value="columns" className="h-[32rem]">
        <ColumnDetailPanel relation={relation} selectedColumn={selectedColumn} onSelectColumn={setSelectedColumn} />
      </TabsContent>
      <TabsContent value="try-it" className="h-[32rem]">
        {selectedColumn ? (
          <TryItPanel relation={relation} column={selectedColumn} />
        ) : (
          <p className="text-sm text-muted-foreground p-4">Select a column under "Columns" first.</p>
        )}
      </TabsContent>
    </Tabs>
  )
}

export default function TableExplorerView() {
  const [selected, setSelected] = useState<CatalogRelation | null>(null)

  return (
    <div className="space-y-6" data-testid="table-explorer">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Database className="size-6" />
          Table Explorer
        </h1>
        <p className="text-muted-foreground text-sm">
          Browse the SQL catalog, inspect column statistics, and compare vector and keyword search.
        </p>
      </div>
      <div className="grid grid-cols-[20rem_1fr] gap-4 items-start">
        <div className="h-[40rem]">
          <SchemaTree selected={selected ? relationRef(selected) : null} onSelectRelation={setSelected} />
        </div>
        {selected ? (
          <DetailPanes relation={selected} />
        ) : (
          <div className="h-[32rem] flex items-center justify-center text-sm text-muted-foreground border rounded-md">
            <span className="flex items-center gap-2">
              <Table2 className="size-4" />
              Select a table or view from the catalog to see its columns.
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
