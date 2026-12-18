// spec: OVERSTORY-IDE-R001.4
import { describeRefusal, refusalState } from '@knuckles-team/arbora-ide/source'

/** The worded state of one refusal code: the code first, then the package's words for it. */
export function refusalText(code: string): string {
  return `${code}: ${describeRefusal(refusalState(code))}`
}
