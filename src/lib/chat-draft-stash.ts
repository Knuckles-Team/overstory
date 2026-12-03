/**
 * In-memory hold for one unsent chat draft across a re-authentication.
 *
 * An expired session unmounts the owner's chat for the sign-in screen. The text
 * returns only to the same owner; any other owner (or a later sign-in as someone
 * else) discards it. It never touches browser storage and carries no attachments.
 */
let held: { owner: string; text: string } | null = null

export function retireDraft(owner: string, text: string): void {
  held = text.trim() ? { owner, text } : null
}

export function reclaimDraft(owner: string): string {
  if (held && held.owner !== owner) held = null
  return held?.text ?? ''
}
