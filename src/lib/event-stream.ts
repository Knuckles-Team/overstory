/**
 * Server-sent events over `fetch`.
 *
 * The browser's own `EventSource` can send no header, so it can not prove a local page.
 * This reads the `data:` lines of each event and nothing else; it does not connect again
 * by itself, because every caller here follows one job to its end.
 */
export interface EventStream {
  close: () => void
}

/** The data of each complete event in `text`, and the rest that is not complete yet. */
export function splitEvents(text: string): { events: string[]; rest: string } {
  const parts = text.replace(/\r\n?/g, '\n').split('\n\n')
  const rest = parts.pop() ?? ''
  const events = parts
    .map((part) =>
      part
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).replace(/^ /, ''))
        .join('\n'),
    )
    .filter((data) => data !== '')
  return { events, rest }
}

export function openEventStream(url: string, onData: (data: string) => void, onEnd: () => void): EventStream {
  const controller = new AbortController()
  const read = async () => {
    const answer = await fetch(url, { headers: { Accept: 'text/event-stream' }, signal: controller.signal })
    if (!answer.ok || !answer.body) return
    const reader = answer.body.pipeThrough(new TextDecoderStream()).getReader()
    let held = ''
    for (;;) {
      const { value, done } = await reader.read()
      if (done) return
      const { events, rest } = splitEvents(held + value)
      held = rest
      for (const data of events) if (!controller.signal.aborted) onData(data)
    }
  }
  void read()
    .catch(() => undefined)
    .then(() => {
      if (!controller.signal.aborted) onEnd()
    })
  return {
    close: () => {
      controller.abort()
    },
  }
}
