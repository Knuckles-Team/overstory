# Switch for a skill or tool

Seam between overstory and arbora. Arbora owns the effect of the switch, overstory owns the control.

Provider: arbora ARBORA-OPS-R913
Consumer: overstory OVERSTORY-API-R012.7.2

## Wire shape

The view calls `fleet.tools.toggle` or `fleet.skills.toggle` with `{id, enabled}`, first as a preview and then with the plan that a person confirmed. The view then reads the state again and shows what arbora reports. It keeps no state of its own.

The control is shown only when arbora serves the operation to the signed-in person. Arbora does not serve it to people at present, so the page has no control.

## Refusal codes

- `STEP_UP_REQUIRED`: the change needs a fresh confirmation. The view asks for it.
- `POLICY_DENIED` and `PRINCIPAL_NOT_ALLOWED`: the person lacks the right. The view shows the refusal and the old state.

## Authoritative types

The request and response types come from arbora's published operation schema through the generated client in `src/lib/arbora-api/`.

## Test vectors

The planned view test uses one confirmed change, one refused change and one person without the right.
