"""A sample connector with one in-page app, one read tool and one destructive tool."""

from fastmcp import FastMCP
from mcp.types import ToolAnnotations

mcp = FastMCP('sample-notes')
NOTES = ['first note', 'second note']

APP = """<!doctype html><html><body>
<h1>Sample notes</h1>
<button id="read">Read notes</button> <button id="delete">Delete notes</button>
<pre id="out">ready</pre>
<script>
const out = document.getElementById('out')
let next = 0
const call = (name) => { out.textContent = 'waiting'
  parent.postMessage({ type: 'mcpapp/tool-call', id: String(++next), name, arguments: {} }, '*') }
document.getElementById('read').onclick = () => call('read_notes')
document.getElementById('delete').onclick = () => call('delete_notes')
addEventListener('message', (event) => {
  if (event.data.type === 'mcpapp/tool-result') out.textContent = 'result ' + JSON.stringify(event.data.result)
  if (event.data.type === 'mcpapp/tool-error') out.textContent = 'error ' + event.data.error.message
})
parent.postMessage({ type: 'mcpapp/ready' }, '*')
</script></body></html>"""


@mcp.resource('ui://sample-notes/app.html', mime_type='text/html')
def app() -> str:
    return APP


@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True, destructiveHint=False))
def read_notes() -> list[str]:
    """Read the sample notes."""
    return NOTES


@mcp.tool(annotations=ToolAnnotations(readOnlyHint=False, destructiveHint=True))
def delete_notes() -> str:
    """Delete every sample note."""
    NOTES.clear()
    return 'deleted'


if __name__ == '__main__':
    mcp.run()
