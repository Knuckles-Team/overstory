# OVERSTORY-IDENTITY data model

No row of this spec stores data. This page names the types that its rows add.

| Type | Row | Fields | Lifetime |
|---|---|---|---|
| Local browser boundary | `OVERSTORY-IDENTITY-R003.1.5` | the handler of the host for one WebSocket path | from the start of the server to its stop; the record of issued objects holds weak references only |
