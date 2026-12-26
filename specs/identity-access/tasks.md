# Browser identity delivery

**States:** SPECIFIED → BUILDING → BUILT (merged source) → ACCEPTED (evidence). Current: **SPECIFIED**; no merged-head acceptance audit has been recorded here.

- [x] T001 OVERSTORY-IDENTITY-R002 Inventory current identity host, Arbora `identity.*` operation names, elevation operation and auth-mode behavior on current main.
- [x] T002 OVERSTORY-IDENTITY-R003.1.1 Replace local bootstrap bypasses with explicit loopback/ack mode and mode doctor; add refusal tests.
- [ ] T003 OVERSTORY-IDENTITY-R004.2 Implement server-side session/CSRF/local-auth flow and migration tests without browser token storage. Depends: ARBORA-IDENTITY-R005.2.
- [x] T004 OVERSTORY-IDENTITY-R005 implement and prove: MFA enrollment and recovery cover TOTP and WebAuthn (rollup; children below)
- [x] T026 OVERSTORY-IDENTITY-R005.1 implement and prove: TOTP challenge and recovery on sign-in
- [ ] T027 OVERSTORY-IDENTITY-R005.2 implement and prove: MFA enrollment and WebAuthn (blocked: the owned enrollment and WebAuthn identity ops are not served yet)
- [x] T005 OVERSTORY-IDENTITY-R006 Connect admin tabs and mapping-rule preview to the generated identity client; delete duplicate direct routes after contract parity.
- [x] T006 OVERSTORY-IDENTITY-R007 Reuse the same elevation operation from UI, chat and A2A; test step-up, two-person approval, expiry and revocation.
- [ ] T007 OVERSTORY-IDENTITY-R009 Run `test-spec.md` including hosted browser and accessibility cases on exact merged source; attach commit and evidence before acceptance.


## Explicit mode delivery and acceptance

- [ ] T008 OVERSTORY-IDENTITY-R003.1 Implement explicit no-auth mode with bounded anonymous policy with upstream producer bindings and the planned installed-stack evidence; remain SPECIFIED until delivered.
- [ ] T009 OVERSTORY-IDENTITY-R003.2 Implement built-in eg authentication through arbora with upstream producer bindings and the planned installed-stack evidence; remain SPECIFIED until delivered.
- [ ] T010 OVERSTORY-IDENTITY-R003.3 Implement external oidc provider interoperability with upstream producer bindings and the planned installed-stack evidence; remain SPECIFIED until delivered.
- [ ] T011 OVERSTORY-IDENTITY-R010 Implement long-session renewal and mode-transition coherence with upstream producer bindings and the planned installed-stack evidence; remain SPECIFIED until delivered.

## Source-only delivery and open integration children

- [x] T012 OVERSTORY-IDENTITY-R003.1.1 Explicit anonymous source refusal boundary. Source mode tests cover anonymous provenance, policy refusal and ambient-authority cleanup. This does not deliver full no-auth journeys.
- [ ] T013 OVERSTORY-IDENTITY-R003.1.2 Complete installed anonymous journeys. Installed positive and adversarial anonymous-policy journeys and native effect qualification remain required.
- [x] T022 OVERSTORY-IDENTITY-R003.1.3 Exported exact anonymous read-route set. One generated set of GET read routes for a host composing explicit no-auth on loopback; writes stay refused.
- [x] T023 OVERSTORY-IDENTITY-R003.1.3.1 No-auth session read answers a fixed mode descriptor. `/auth/session` returns `mode: none` with no principal; other modes are unchanged.
- [x] T014 OVERSTORY-IDENTITY-R003.2.1 EG boundary configuration source refusal. Source factory tests reject missing and untyped EG callbacks without provisioning credentials.
- [ ] T015 OVERSTORY-IDENTITY-R003.2.2 Installed EG identity journeys. Installed real producer/browser qualification remains required; source configuration refusal is not login support.
- [x] T016 OVERSTORY-IDENTITY-R003.3.1 OIDC configuration source refusal. Source factory tests reject incompatible owners and incomplete browser OIDC configuration.
- [ ] T017 OVERSTORY-IDENTITY-R003.3.2 External provider interoperability qualification. Protocol fixtures and each claimed live provider remain required; configuration tests do not qualify provider interoperability.

## Workspace account source and remaining session acceptance

- [x] T018 OVERSTORY-IDENTITY-R004.1 Deliver the shared workspace account menu and its rendered source regressions. Keep fixture identity and mocked HTTP evidence separate from installed acceptance.
- [ ] T019 OVERSTORY-IDENTITY-R004.2 Qualify all original local account flows, session fixation, CSRF, logout/replay and credential-storage guarantees on the exact installed stack.

The parent OVERSTORY-IDENTITY-R004 remains incomplete while its installed child is open. Source component checks do not close OVERSTORY-IDENTITY-R009 accessibility acceptance.

## Row coverage

- [x] T020 OVERSTORY-IDENTITY-R008 implement and prove: Identity or tenant change invalidates cached protected data
- [x] T021 OVERSTORY-IDENTITY-R001 implement and prove: Release-qualification identity test client supports a live sign-in probe
- [x] T024 OVERSTORY-IDENTITY-R003.3.3 JWKS fetching honours the configured CA bundle and reports why it failed. Touches `agent/overstory/host.py`, `agent/overstory/server.py`, `tests/test_jwks_private_ca.py`.
- [x] T025 OVERSTORY-IDENTITY-R003.3.4 Only a real 401 or a signed-out session body signs the browser out. Touches `src/lib/arbora-api/invoke.ts`, `src/lib/auth-api.ts`, `src/lib/auth.ts`, `src/lib/identity-session.ts`, `src/lib/__tests__/identity-no-spurious-signout.test.tsx`.
- [ ] T028 OVERSTORY-IDENTITY-R011 The only person of a new system is asked once whether they approve every kind themselves.
  - Files: new: `src/components/OwnerApproverQuestion.tsx`, new: `src/lib/owner-approvers.ts`, `src/App.tsx`, new: `src/components/__tests__/OwnerApproverQuestion.test.tsx`.
  - Wire: `identity.owner_approvers.get`, `approvals.reauth` and `identity.owner_approvers.choose` with `{choice, list_digest}`. Wire change: no.
  - Refusal triggers: the four codes come from the producer and are shown with its message; the client adds no code.
  - Machine: the state is the producer's; the client holds only whether the question is open.
  - Storage: n/a: nothing is stored, also not that the question was closed.
  - Semantics: one answer in flight at a time; the digest sent is the one of the list on the screen.
  - Limits: the question shows up to 64 groups and scrolls.
  - Security: the second factor is checked by the producer; the client never claims it; a session of an agent never gets the question.
  - Out of scope: the membership of more people and the text of the question (ARBORA-IDENTITY-R034).
  - Accept: `uv run pnpm run test -- src/components/__tests__/OwnerApproverQuestion.test.tsx`.
- [ ] T029 OVERSTORY-IDENTITY-R012 Sign-in shows what waits after an upgrade or a recovery.
  - Files: new: `src/components/SignInNotices.tsx`, `src/App.tsx`, new: `src/components/__tests__/SignInNotices.test.tsx`.
  - Wire: reads `governed.kinds.pending` and the session field `security_notice`. Wire change: no.
  - Machine: n/a: the client holds only whether the second notice is closed for this session.
  - Storage: n/a: nothing is stored.
  - Limits: each sentence has at most 500 characters; a longer one is cut and marked as cut.
  - Security: plain text, never read as markup; the client decides nothing.
  - Out of scope: the texts and the request (arbora).
  - Accept: `uv run pnpm run test -- src/components/__tests__/SignInNotices.test.tsx`.
- [x] T033 OVERSTORY-IDENTITY-R003.1.4 The server starts with the browser boundary its host issues. Touches `agent/overstory/local_browser_boundary.py`, `e2e/loopback_browser_boundary_test.py`, `scripts/loopback-arbora-venv.sh`, `.github/workflows/ci.yml`.
- [x] T031 OVERSTORY-IDENTITY-R004.3 The sign-in page of an unfinished installation names the operator command. Touches `src/components/SignInPanel.tsx`, `src/lib/auth-api.ts`, `src/lib/auth.ts`, `src/components/__tests__/SignInPanel.test.tsx`.
- [x] T032 OVERSTORY-IDENTITY-R013 Approvals have their own page, with a code for a request of one's own. Touches `src/components/views/ApprovalsView.tsx`, `src/components/views/FleetView.tsx`, `src/lib/approvals.ts`, `src/lib/api.ts`, `src/lib/nav-registry.ts`, `agent/overstory/host.py`, `agent/overstory/server.py`.
- [x] T034 OVERSTORY-IDENTITY-R014 arbora says who a person is and what they may do. Touches `agent/overstory/people.py`, `agent/overstory/server.py`, `agent/overstory/host.py`, `agent/overstory/oidc_session.py`, `agent/overstory/browser_control.py`, `src/components/SignInPanel.tsx`, `src/lib/auth.ts`.
- [x] T035 OVERSTORY-IDENTITY-R015 Without a sign-in, the secret of the local page makes the person. Touches `agent/overstory/local_page.py`, `agent/overstory/people.py`, `agent/overstory/server.py`, `src/lib/local-page.ts`, `src/lib/event-stream.ts`, `src/lib/csrf.ts`, `src/lib/auth.ts`, `src/main.tsx`, `src/Chat.tsx`, `src/components/views/ExtractionView.tsx`, `src/components/SignInPanel.tsx`.
- [x] T036 OVERSTORY-IDENTITY-R016 A sign-out ends the session itself. Touches `agent/overstory/page_sessions.py`, `agent/overstory/open_connection.py`, `agent/overstory/oidc_session.py`, `agent/overstory/people.py`, `agent/overstory/server.py`.
- [ ] T037 OVERSTORY-IDENTITY-R003.1.5 The browser boundary type and its path belong to overstory. Touches `agent/overstory/local_browser_boundary.py`, `tests/test_local_browser_boundary.py`; arbora changes its web host in the same round.
- [ ] T038 OVERSTORY-IDENTITY-R003.1.6 The host passes in the checked operation transport. Touches `agent/overstory/host.py`, `agent/overstory/server.py`.
