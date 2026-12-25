// The page's own app host and approval dialog, around the app of the sample connector.
import { createRoot } from 'react-dom/client'
import '../../../src/index.css'
import { McpAppHost } from '../../../src/components/mcp/McpAppHost'
import { ConfirmDialog } from '../../../src/components/served/ConfirmDialog'

const noArguments = { type: 'object', properties: {}, additionalProperties: false }
const tools = ['read_notes', 'delete_notes']

createRoot(document.getElementById('root')!).render(
  <>
    <McpAppHost
      server="sample-notes"
      meta={{ resourceUri: 'ui://sample-notes/app.html' }}
      allowedTools={tools}
      allowedToolSchemas={new Map(tools.map((name) => [name, noArguments]))}
      title="Sample notes"
    />
    <ConfirmDialog />
  </>,
)
