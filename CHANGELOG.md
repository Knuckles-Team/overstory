# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [3.2.0] - 2026-12-18

Sign-in with Okta was not tested against a live Okta organisation in this release. Sign-in through Keycloak and with an engine account is tested against real servers.

### Added
- The model picker and the overview count list arbora's model profiles; the panels for issuer key
  rotation and SCIM clients are gone, because arbora serves neither (ARBORA-IDENTITY-R018.5, R018.8).
- An earth page: a globe over the served world data, with bundled public-domain imagery and no third-party tile host.
- Knowledge pages compare retrieval quality, search bookmarks and lay gallery items out by embedding.
- The graph view follows live changes, expands neighborhoods with animation and draws engine overlays.
- Dashboards can be saved, shared and browsed, with map, pie, graph, scatter and line panels.
- Host logs open from the signed-in session, and the workspace has saved views, recents, a shortcut sheet and Undo.
- The design tokens carry the biome palette and the feature-motion scale. They also ship as the `@knuckles-team/arbora-design-tokens` package.

### Changed
- The page asks before arbora changes something: it says what changes, and sends the change after your yes. Before, a new installation refused most changes.
- Signing out ends the session itself, so a copy of its cookie opens nothing. This also works while the sign-in provider does not answer.
- When a chat message gets no answer, the chat says why and names the request number. It names arbora's address when arbora can not be reached.
- A local install without a sign-in gives its page a secret of its own. The address that `arbora open` prints works once; other programs on the computer get nothing. Without the secret the page says how to open it again.
- **Action needed: update arbora together with this version.** With a sign-in provider, arbora now says who a person is and what they may do; rights in the provider's token are no longer read. With an older arbora the old rule stays, and a refused operation says that arbora needs an update.
- Arbora City comes from the `@knuckles-team/arbora-city` package.
- Pages reserve their space, so no screen shifts while data loads.
- The sign-in page of an installation without an administrator shows the command that creates one. It no longer shows a form with a setup code, because no server accepted it.

### Removed
- The ON and OFF button of a tool on the skills page. It only stored a mark; the tool stayed in use either way.

### Fixed
- In-page connector apps can call tools and load their page for every signed-in person again; arbora decides per tool and resource. Before, both answered "forbidden" below administrator. A call that needs an approval asks in the page's own dialog. Adding, changing and deleting servers stays with administrators.
- An identity change ends every live stream and clears the state of other tabs. Drafts stay.
- Text contrast and accessible names meet the accessibility checks on every screen.
- A release rebuilds from its commit with identical bytes.
- The server starts with the local browser boundary that arbora issues. It refused it before.

- Without a sign-in, pages that ask arbora (sessions, connector tools, data sources) now ask as you. A refusal of arbora shows as an error and no longer as an empty result.
- A route never answers success with a refusal or an error inside: an unreachable service is a 502, a failed or
  unavailable file delete is an error. The three routes that wrote chat history are gone; the page only reads it.
- Approvals: approve or refuse with a reason, say who has to decide, and confirm your own request with a new
  sign-in on its own page. The page asks arbora's approval operations; there is no code field any more.
## [3.1.1] - 2026-11-20

### Fixed
- JWKS fetching trusts the configured CA bundle (`SSL_CERT_FILE`), so a JWKS URL on a private-CA host verifies. A TLS or reachability failure now raises a distinct refusal reason and is logged at warning level without token contents. This fixes a sign-in loop where every API call answered 401.

## [3.1.0] - 2026-11-20

### Added
- Arbora City at `/apps/city`: the platform as a living city, a 3D view with a 2D accessible schematic, a WebMCP operator surface, deterministic seeded growth from graph facts, an edit layer that regrowth never overwrites, and zoom-layered synthesized audio.
- `exported_anonymous_read_routes` in `overstory.auth_policy`: the exact set of read routes a trusted host composes in explicit no-auth mode on loopback.

## [3.0.0] - 2026-10-30

### Changed
- **BREAKING:** the `agent-webui` distribution is replaced by `overstory` 3.0.0.
- **Renamed to Overstory (hard cutover)** — the PyPI distribution is now
  `overstory` (was `agent-webui`), the import package is `overstory` (was
  `agent_webui`), and every `AGENT_WEBUI_*` environment variable is now
  `OVERSTORY_*` with no fallback read of the old names. The frontend package is
  `overstory`, browser storage keys moved from `agent-webui-*` to
  `overstory-*`, and spec prefixes `WEBUI-`/`FIN-UI-` are `OVERSTORY-`. The
  release workflow publishes only the `overstory` distribution.

### Removed
- **Container image** — the Docker image build is gone: the release workflow
  no longer runs `publish-docker`, and `docker/` and `.dockerignore` no longer
  exist. agent-webui ships only as a PyPI package (wheel and sdist) that Arbora
  installs through its `webui` extra and serves in-process.

## [2.8.3] - 2026-10-29

### Security
- **Dependencies** — adopt meristem 4.0.1 (pydantic-ai-harness 0.63, which fixes
  CVE-2026-114386) with `pydantic-ai-slim` pinned to 2.63.0.

## [2.8.2] - 2026-10-24

### Fixed
- **Container image** — the image build copies the patches, site scripts,
  mkdocs.yml and README.md that the frontend stage needs, so the release
  publishes the container again.

## [2.8.1] - 2026-10-24

### Fixed
- **Route purpose** — every registered view now shows its registry purpose,
  with rendered role-filter and complete route census acceptance.
- **Browser control** — the attended browser-control disclosure sits in normal
  document flow instead of overlaying content.

## [2.8.0] - 2026-10-23

### Added
- **Agent-built dashboards** — dashboard panels and WebMCP tools let an agent
  compose, preview and lay out live dashboards.
- **Responsive semantic workspace** — Work, Explore and Operate workspaces with
  shared registered navigation, a bounded command palette over loaded
  destinations, and context and current-response task links.
- **Query lenses** — scoped Explore query and validation lenses and an attended
  query editor with tool actions.
- **Work task lifecycle** — guarded task refresh and cancellation.

### Changed
- **Conversation identity** — chat turns use explicit conversation identity and
  carry the run identity Arbora returns for the admitted task.
- **Python support** — requires Python 3.12 or newer; CI runs 3.14.

## [2.6.3] - 2026-09-29

### Fixed
- **Privacy guard** — platform identity is ignored on CI and cloud sessions.
- **Release intent** — release-neutral commits after a published version are
  skipped instead of re-entering the publication pipeline.

### Changed
- **Development gates** — hooks skip missing tools locally and fail closed in
  CI; the release workflow gates on the repository's own pre-commit config.
- **Bootstrap** — one-command setup from a fresh clone (`scripts/bootstrap.sh`).
- **Specifications** — WebUI program specs, requirement delivery states, and
  the finance asset manager specification were added under `specs/`.

## [2.6.0] - 2026-09-14

### Added
- **Governed contact delivery API** — `agent_webui.contact_delivery` defines the
  bounded delivery contract, and `create_agent_web_app(..., contact_delivery=...)`
  wires an authenticated, same-origin `POST /api/contact` route that fails closed
  when its host-provided adapter or server policy is unavailable.
- **Interactive KG extraction view (CONCEPT:ECO-4.43)** — `ExtractionView.tsx`, an SSE-streamed
  fact-extraction cockpit over `/api/enhanced/extract/*` with Sigma.js edge-cards and longest-path
  surfacing. Includes a feature guide in `docs/`.
- **Usage & Cost view (CONCEPT:ECO-4.41)** — agentsview-parity dashboard surfacing per-model usage
  and cost over the backend `/api/observability` store.

- **SWE Agent view (OS-5.34)** — `SweView.tsx`, a new sidebar view (`/swe`) for the KG-grounded
  software-engineering agent. Creates a developer-workspace runtime session
  (`POST /api/runtime/sessions`), sends shell actions (`/act`), and renders the **live
  action/observation event stream** over SSE (`/events`) beside a **KG-provenance panel** that
  shows the `WorkspaceAction` steps and the `Code` symbols each edit mutated
  (`/provenance`, KG-2.64) — the differentiator over a flat log. Adds typed client methods +
  DTOs (`SweProvenanceAction`/`SweMutatedEdge`/`SweBenchReport`) to `lib/api.ts`.
- **Ontology Operator UI** — Three operator views surfacing the `agent-utilities` ontology system (`kg.ontology`) over live `/api/enhanced/ontology/*` routes (no fixtures), resolved against the same `IntelligenceGraphEngine` backend and gated by `kg.ontology.permissioning.enforce`.
  - `ObjectExplorerView.tsx` — faceted/full-text object-set search with property filters, results table, pivot across a link type, search-around (N-hop related objects), aggregate metrics (count/sum/avg/min/max, optionally grouped), bulk Actions on a row selection through the governed `ActionExecutor` (Edit-Ledger writeback, HITL approve for high-risk verbs), and save/list of object sets.
  - `ObjectView.tsx` — single-object hub renderer: value-type-aware properties, computed derived properties, in/out links grouped by link type, marking/permission badges, bitemporal edit-history timeline, inline edit/revert; `variant` (full/panel) and `layout` (standard schema-derived / configured stored widget composition).
  - `VertexView.tsx` — graph-canvas exploration over an object-set seed with link-type expansion, per-node derived-property computation, and a what-if scenario mode (remove nodes, recompute an aggregate scenario metric, compare baseline vs delta).
  - Backend (`agent/agent_webui/api_extensions.py`): `/ontology/object-types`, `/property-types`, `/interfaces[/{name}/implementers]`, `/object-set/{search,search-around,pivot,aggregate,save,list,action}`, `/actions`, `/object/{id}[/edit,/revert]`, `/function/invoke`, `/derive`, `/document/process`, and `/object-view/{type}` (GET/POST). Maps to ontology concepts KG-2.38/40/41/47/48 and the action-type extension KG-2.42.
- **Ecosystem Integration (CONCEPT:ECO-4.7)** — Classified as `FrontendPackage` in the kernel ecosystem topology. Inherits project-aware context (KG-2.14) from `agent-utilities` kernel.
- **CONCEPT:KG-2.18: Topological Graph Visualization** — Replaced legacy canvas with scalable WebGL Sigma.js visualization capable of 100K+ nodes. Added ForceAtlas2 physics and interactive GraphOverlayUI.

### Changed
- **Infra & ecosystem handlers fail honestly** — infra handlers no longer fabricate success, and the
  ecosystem dashboards are de-stubbed onto the live MCP fleet (verified, no simulated success).

## [1.2.0] - 2026-07-03

### Changed
- Pin the `agent-utilities[agent,graph]` test dependency to `>=1.4.0` — consumes the numpy-free
  epistemic-graph kernel backend + per-package ontology federation (dependency-cascade after
  epistemic-graph 2.8.0 → agent-utilities 1.4.0).

## [1.1.0] - 2026-07-03

### Added
- **Admin console view** (`AdminView.tsx` + `admin/` panels) — tenants, shard topology/health,
  RBAC, and backup/PITR over the engine admin APIs. Shards fully wired; RBAC/backup surfaced as
  clearly-labeled read-only panels where only the UDS engine op exists (no REST twin) — no fabricated data.
- **Live dashboards view** (`dashboards/` — PromQL, logs, traces panels + a composable shell with
  time-range + auto-refresh). PromQL + traces wired to `/graph/promql` + `/graph/traces`; logs marked
  placeholder until `/graph/logs` REST twin lands. Dependency-free inline SVG line chart.

## [0.37.0] - 2026-06-06

### Added
- **Visual Workflow Editor (D9)** — New node-based `/workflows` view for composing, editing and running agent workflows visually, round-tripping the backend canonical `WorkflowSpec`.
  - Frontend: `@xyflow/react` (React Flow) canvas with six custom node kinds (Agent, Tool, Skill, Step, Team, Router), a capabilities-driven drag-and-drop `NodePalette`, a Radix-based `Inspector` (model / system prompt / tool tags / required capability), and a toolbar (New / Load / Save / Run / auto-layout) with live per-node run status (idle → running → done/error) plus best-effort capability-validation warnings.
  - Serializer (`src/lib/workflow.ts`): stable canvas ↔ `WorkflowSpec` mapping — `orchestrates` from prefixed `agent:`/`tool:`/`skill:` refIds, `steps` from the topological order of the DAG; a persisted canvas sidecar restores the layout verbatim on reload.
  - Backend (`agent_webui/api_extensions.py`): `GET /workflows`, `GET /workflows/capabilities`, `POST /workflows` (persists a canonical `WorkflowSpec` plus a `:WorkflowCanvas` sidecar), and `POST /workflows/{wid}/run` (dispatches via `AgentOrchestrationEngine.dispatch(mode="workflow")`, degrading to `{status:"error"}` instead of 500). Orchestration imports are lazy/guarded.
  - Tests: vitest serializer round-trip + validation suite and a view smoke test; pytest coverage for the new endpoints; a Playwright e2e (`e2e/workflow-editor.spec.ts`).

## [1.1.0] - 2026-02-16

### Added
- show tool error text in modal dialog

## [1.0.0] - 2026-01-09

### Added
- setup automation
