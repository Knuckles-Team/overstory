/** A `fleet.status` answer as arbora gives it, with what a test says about its children. */
import recorded from './recorded.json'

export function fleetStatusAnswer(children: object): { value: Record<string, unknown> } {
  return { value: { ...recorded['fleet.status'][0].value, children } }
}
