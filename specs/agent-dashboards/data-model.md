# OVERSTORY-DASH data model

The fleet panel type (R017) adds no stored record of its own: its rows are the served read's answer type, and the dashboard document keeps its schema.

- The document keeps its schema: `Dashboard { schema_version, id, title, revision, params[], panels[] }` and `Panel { id, title, viz, query, layout, options }` (R001); the fleet panel is a panel type value beside the table, line, bar and KPI types, with no query of its own — it reads the served running-agents operation.
- The rendered row is the served running-agents answer: agent id, run id, stage and budget draw per running agent (`ARBORA-CAPACITY-R755`); the panel maps it to one table row without reshaping it.
- An empty fleet is the empty row set; a refused read is a state, not a row.
- No catalog asset changes: the document's asset type stays the dashboard document's.
