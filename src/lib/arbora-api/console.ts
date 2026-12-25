/** What the pages of arbora's own confirmations share. */
import { z } from 'zod'
import { ArboraApiError } from '@/lib/arbora-api/invoke'

/** Where the identity provider asks for the new sign-in. */
export const addressSchema = z.object({ address: z.url({ protocol: /^https?$/ }) })

export function sentenceOf(reason: unknown): string {
  if (!(reason instanceof ArboraApiError)) return 'The confirmation could not be read. Try again.'
  return reason.sentence || reason.message
}
