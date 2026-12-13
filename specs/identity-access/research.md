# OVERSTORY-IDENTITY — Research

## Grounding

- Sign-in panel: `src/components/SignInPanel.tsx:162` defines the second-factor form for `OVERSTORY-IDENTITY-R005.1`.
- Account calls: `src/lib/auth-api.ts:74` signs in, `src/lib/auth-api.ts:78` verifies the second factor and `src/lib/auth-api.ts:94` signs out.
- Identity client: `src/lib/arbora-api/identity.ts:183` defines `invokeIdentity` for `OVERSTORY-IDENTITY-R002`, `OVERSTORY-IDENTITY-R006` and `OVERSTORY-IDENTITY-R007`.
- Admin route: `src/lib/nav-registry.ts:134` declares `admin` and `src/components/views/AdminView.tsx:860` renders the tabs.
- Elevation route: `src/lib/nav-registry.ts:1104` declares `admin.elevation` and `src/components/views/ElevationView.tsx` renders it for `OVERSTORY-IDENTITY-R007`.
- Elevation operations: the `access.elevation.*` entries of the `IdentityOp` union at `src/lib/arbora-api/identity.ts:44`, called through `invokeIdentity` at `src/lib/arbora-api/identity.ts:183`.
- Identity events: `src/lib/identity-events.ts:5` defines `invalidateIdentity` for `OVERSTORY-IDENTITY-R008`.
- Shared session: `src/lib/identity-session.ts:15` defines `createIdentitySession` for `OVERSTORY-IDENTITY-R010`.
- Session read: `src/lib/auth.ts:78` reads the session and `src/lib/auth.ts:118` resolves the identity.
- Auth mode policy: `agent/overstory/auth_policy.py:28` validates a mode and `agent/overstory/auth_policy.py:58` defines the anonymous read policy.
- Boundary composition: `agent/overstory/server.py:1751` configures the served boundary for `OVERSTORY-IDENTITY-R003.1.1`, `OVERSTORY-IDENTITY-R003.2.1` and `OVERSTORY-IDENTITY-R003.3.1`.
- No-auth session: `agent/overstory/server.py:1905` answers the fixed descriptor for `OVERSTORY-IDENTITY-R003.1.3.1`.
- Anonymous routes: `agent/overstory/apps/__init__.py:56` builds the anonymous read set.
- Key set fetch: `agent/overstory/host.py:383` fetches the key set and raises `jwks_tls_failure` or `jwks_unreachable` at `agent/overstory/host.py:406`.
- OIDC session: `agent/overstory/oidc_session.py:1927` answers the session read.
- Provisioning: `scripts/provision_identity.py:413` reconciles the test client for `OVERSTORY-IDENTITY-R001`.
- Account menu: `src/components/UserMenu.tsx:124` defines the menu for `OVERSTORY-IDENTITY-R004.1`.
- Local MFA panel: `src/components/ProfileDialog.tsx:320` defines `LocalMfaSection` and `src/lib/auth-api.ts:128` begins TOTP enrollment for `OVERSTORY-IDENTITY-R005.2`; the host serves no `/auth/mfa/*` route.
- Accessibility test: `e2e/identity-accessibility.spec.ts:18` loops viewports for `OVERSTORY-IDENTITY-R009`.
- Cross-repo rows: `ARBORA-IDENTITY-R006.3`, `ARBORA-IDENTITY-R018.8`, `ARBORA-IDENTITY-R025`, `ARBORA-IDENTITY-R001.1` and `ARBORA-IDENTITY-R004.7.3`.

## Assumptions

- A-1: Arbora serves the identity operations that the admin tabs call. Status: resolved-by-fact `src/lib/arbora-api/identity.ts:183`. Decision: the tabs show an unavailable state when an operation is not served.
- A-2: The key set failure reasons are lowercase words, so they cannot be refusal codes. Status: decided D-1. Decision: `OVERSTORY-IDENTITY-R003.3.3` states `Refuses: none.` and names the reasons in its row.
- A-3: Server refusals in the Python host are error messages with no upper-snake code. Status: resolved-by-fact `agent/overstory/auth_policy.py:28`. Decision: the startup rows state `Refuses: none.`

## Gap sweep

- crud: OVERSTORY-IDENTITY-R006
- consumers: OVERSTORY-IDENTITY-R007
- config: OVERSTORY-IDENTITY-R003.3.1
- docs: OVERSTORY-IDENTITY-R009
- observability: OVERSTORY-IDENTITY-R003.3.3
- security-privacy: OVERSTORY-IDENTITY-R004.2
- performance: OVERSTORY-IDENTITY-R010
- deploy: OVERSTORY-IDENTITY-R001
- non-goals: OVERSTORY-IDENTITY-R003.1.1

## Contradictions

- same-repo: C-1 and C-2 below
- cross-repo-index: C-3 below; every cited `ARBORA-IDENTITY` row exists in the index
- constitution: none found; the browser reads identity only through the arbora client and the session boundary
- ecosystem-boundaries: none found; arbora owns the identity operations and overstory only shows them
- C-1: Several rows describe files and tests as planned that now exist, for example `src/components/views/ElevationView.tsx` and `test_installed_anonymous_journeys`. Resolution: decided D-2.
- C-2: Row `OVERSTORY-IDENTITY-R003.1.3.1` said `resolveIdentity` must change, while `src/lib/auth.ts:118` already resolves a no-auth session. Resolution: resolved `src/lib/auth.ts:118`.
- C-3: `spec.md` cited `MERISTEM-SEC-R006` as the related elevation row, but no meristem commit ever contained that ID. The elevation row is `AU-SEC-R006` in meristem's `agent-security-policy` spec, deleted in meristem `c45f277c0` and re-homed by the EG, graph-os and SDK lanes; neither ID is in the cross-repository index. Resolution: decided D-3.

## Decisions

- D-1: A refusal code needs an underscore. Rows that refuse with a message, a lowercase reason or a local state state `Refuses: none.`
- D-2: Status markers stay as written, because status is computed. Row text that names a planned file keeps its Shape, and the check lists the built file.
- D-3: The `spec.md` elevation citation keeps its name `MERISTEM-SEC-R006`, the prefix meristem's own specs README still lists for `agent-security-policy`. The row it names was `AU-SEC-R006` before the deletion and is absent from the index under every name. Repoint once the re-homed row lands in an indexed repository.

## Alternatives

- Treat loopback bootstrap as an implicit authentication mode. Rejected: it hides a bypass, so the wizard shows it as a separate setup state.
- Store the session token in browser storage. Rejected: the server holds the session and the browser holds no credential.

## Review

- Author: spec-readiness author agent OV-B
- Reviewer: independent review lane (spec-review), 2026-12-11
- R-1: `OVERSTORY-IDENTITY-R007` called `ElevationView` planned and new, but `src/components/views/ElevationView.tsx` exists (landed in `28381217`) and `src/lib/nav-registry.ts:1104` registers it. The row now describes the built view and its bound test. Closed by: OVERSTORY-IDENTITY-R007
- R-2: `OVERSTORY-IDENTITY-R007` named the operation `eg.security.RbacElevation`, but the view calls `access.elevation.list`, `request`, `approve` and `revoke` through `invokeIdentity`. The caller chain now names those operations and the `admin.elevation` route cite; the chat-parity claim is dropped because no chat elevation surface exists. Closed by: OVERSTORY-IDENTITY-R007
- R-3: `OVERSTORY-IDENTITY-R005.2` hand-wrote the status word SPECIFIED and a Blocked clause. The row now states from the code: the local TOTP panel exists, the host serves no `/auth/mfa/*` route, and WebAuthn and the typed identity operations path stay unbuilt. Closed by: OVERSTORY-IDENTITY-R005.2
- R-4: `spec.md` cited `MERISTEM-SEC-R006`, which no meristem commit ever contained; the elevation row is `AU-SEC-R006` in meristem's deleted `agent-security-policy` spec. The citation stays with a contradiction and a decision. Closed by: decided D-3
- R-5: Refuses codes of `OVERSTORY-IDENTITY-R002`, `R006` and `R007` match `src/lib/arbora-api/identity.ts:170-177`. Closed by: OVERSTORY-IDENTITY-R002
- Hand-checked so far: OVERSTORY-IDENTITY-R002, R005.1 (twice), R005.2 (twice), R006, R007 (twice) and R008; the MERISTEM-SEC-R006 citation provenance; and the planned-test sweep of R001, R003.1.2, R003.2.2, R003.3.2, R004.2, R007, R009 and R010.
- Note: the sign-in recovery-code toggle (`src/components/SignInPanel.tsx:190`) has no rendered test; the R005.1 verification cell now says so instead of claiming a recovery test.

- Independent review (independent review lane (spec-review), 2026-12-11): mechanically verified all 27 rows against the code at the branch tip — every cited `file:line`, `file::symbol` and bound-test path resolves and each computed delivery_state is plausible — and deep-checked 6 of them semantically (Trigger/Outcome/Refuses vs implementation; bound tests assert the outcome, not just imports).
- No untrue row found: the semantic deep-check and the mechanical pass over every row agree with the code; the readiness lane's closures stand.
