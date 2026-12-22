# Approver notices

The two texts and the two operations are owned by arbora; this file is the client side.

Provider: arbora ARBORA-IDENTITY-R034
Provider: arbora ARBORA-OPS-R918.12
Provider: arbora ARBORA-OPS-R945.10
Provider: arbora ARBORA-IDENTITY-R036
Consumer: overstory OVERSTORY-IDENTITY-R011
Consumer: overstory OVERSTORY-IDENTITY-R012

## Wire shape

- `governed.kinds.pending` answers `{action_id, kinds, notice}`; the session read may carry `security_notice`.
- `identity.owner_approvers.get` answers `{state, question, groups: [{group_id, scopes, approves}], list_digest}`.
- `identity.owner_approvers.choose` takes `{choice, list_digest}`.
- `approvals.reauth` runs the second factor of the session.

## Refusal codes

- `IDENTITY_OWNER_CHOICE_ANSWERED`: passes through with the served message.
- `IDENTITY_OWNER_NOT_SOLE`: passes through with the served message.
- `IDENTITY_OWNER_REAUTH_REQUIRED`: passes through with the served message.
- `IDENTITY_OWNER_LIST_CHANGED`: passes through with the served message.

## Authoritative types

`ApproverGap`, `OwnerApproverOffer` and `OwnerApproverChoice` of the arbora operation registry.

## Test vectors

- `src/components/__tests__/SignInNotices.test.tsx::served_notices_show_after_sign_in_and_link_to_the_request`
- `src/components/__tests__/OwnerApproverQuestion.test.tsx::the_owner_is_asked_once_and_only_the_answer_is_sent`
