// spec: OVERSTORY-API-R011.7
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { askPerson } from '@/lib/arbora-api/confirm'
import { ConfirmDialog } from '../ConfirmDialog'

function Editor() {
  const [text, setText] = useState('')
  return (
    <>
      <textarea
        aria-label="Note"
        value={text}
        onChange={(event) => {
          setText(event.target.value)
        }}
      />
      <ConfirmDialog />
    </>
  )
}

function ask() {
  let answer: Promise<boolean> | undefined
  act(() => {
    answer = askPerson({ op: 'memory.delete', params: { key: 'garden' } })
  })
  return answer
}

describe('ConfirmDialog', () => {
  it('says what changes, and waits for the person', async () => {
    render(<Editor />)
    expect(screen.queryByRole('dialog')).toBeNull()
    const answer = ask()
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('Forget this memory entry.')
    expect(dialog.textContent).toContain('garden')
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await expect(answer).resolves.toBe(true)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it.each(['button', 'escape'])('keeps what was typed after a no (%s)', async (way) => {
    render(<Editor />)
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'my text' } })
    const answer = ask()
    if (way === 'button') fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    else fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    await expect(answer).resolves.toBe(false)
    expect((screen.getByLabelText('Note') as HTMLTextAreaElement).value).toBe('my text')
  })
})
