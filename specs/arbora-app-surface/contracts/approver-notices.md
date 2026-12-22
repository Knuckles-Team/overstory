# Approver notices

The two texts and the two operations are owned by arbora; this file is the client side.

Provider: arbora ARBORA-OPS-R945.7
Consumer: overstory OVERSTORY-APPS-R060

## Wire shape

- `approvals.list`: an item may carry `approver_gap: {needed, possible, groups, notice}`; the filter `without_approver` needs `identity:read`.

## Refusal codes

- The list adds no code; a refused read is the refusal of `approvals.list`.

## Authoritative types

`ApproverGap`, `OwnerApproverOffer` and `OwnerApproverChoice` of the arbora operation registry.

## Test vectors

- `src/components/views/__tests__/InboxView.test.tsx::a_request_nobody_can_approve_shows_the_served_notice`
