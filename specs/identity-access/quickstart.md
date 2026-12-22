# OVERSTORY-IDENTITY quickstart

Run the proofs from the repository root.

## Component and client tests

```bash
pnpm exec vitest run src/components/__tests__/SignInPanel.test.tsx src/components/__tests__/UserMenu.test.tsx src/components/views/__tests__/AdminView.test.tsx src/lib/__tests__/identity-lifecycle.test.tsx src/__tests__/chat-store-identity.test.tsx
```

Expected: sign-in, account menu, admin tabs, lifecycle and cache ownership tests pass.

## Server mode tests

```bash
uv run pytest tests/test_explicit_auth_modes.py tests/test_oidc_configuration_intent.py tests/test_local_browser_boundary.py
```

Expected: no-auth, EG and OIDC configuration refusals pass.

## Installed qualification (R003.2, R003.3, R004.2)

```bash
scripts/loopback-arbora-venv.sh <venv dir> <built wheel>
<venv dir>/bin/python tests/qualification/run_installed.py --python <venv dir>/bin/python --output <evidence dir>
<venv dir>/bin/python -m pytest -o pythonpath= e2e/loopback_keycloak_test.py e2e/loopback_engine_login_test.py
```

Expected: the composed-mode, OIDC, Keycloak and engine-account journeys pass and none is skipped. The local-account journeys are still planned.
