# OVERSTORY-CITYHOST — Implementation tasks

Governing spec: [spec.md](spec.md). Design: [plan.md](plan.md). Rows: [requirements.md](requirements.md).

Each task line reads `- [ ] T001 [P] [US1] <ID>-R012.4 description`. Tasks run producer first: a row's tasks follow the tasks of every row in its `Depends:` clause.

- [x] T001 [US1] OVERSTORY-CITYHOST-R001 Implement and bind the test for The city route and its surface.
- [x] T002 [US1] OVERSTORY-CITYHOST-R002 Implement and bind the test for The package is a dependency and the kit is fetched at build.
- [x] T003 [US2] OVERSTORY-CITYHOST-R006 Implement and bind the test for The host gateway allowlists the package operations.
- [x] T004 [US1] OVERSTORY-CITYHOST-R004 Implement and bind the test for The browser transport posts to the host gateway.
- [x] T005 [US1] OVERSTORY-CITYHOST-R003 Implement and bind the test for The page mounts the engine with one call and disposes it.
- [x] T006 [US1] OVERSTORY-CITYHOST-R001.1 Implement and bind the test for An explicit anonymous local sandbox mounts the labelled demo.
- [x] T007 [US1] OVERSTORY-CITYHOST-R005 Implement and bind the test for The WebMCP tools dispatch through the engine handle.
- [x] T008 [US2] OVERSTORY-CITYHOST-R006.1 Implement and bind the test for No credential or identity reaches the browser.
- [x] T017 [US2] OVERSTORY-CITYHOST-R006.2 Implement and bind the test for A city write previews its plan and the confirm runs it.
- [ ] T018 [US2] OVERSTORY-CITYHOST-R006.2 Also send the request control `require_plan: true` on each unconfirmed write, once the minimum Arbora release serves it. It closes the time between the read of the spec and the write, and it gives a preview for operations that ask for no confirmation themselves.
- [x] T019 [US2] OVERSTORY-CITYHOST-R006.3 Implement and bind the test for A city read needs the read scope only.
- [x] T009 [US3] OVERSTORY-CITYHOST-R007.1 Implement and bind the test for The route manifest names the isolated routes.
- [x] T010 [US3] OVERSTORY-CITYHOST-R007.2 Implement and bind the test for Only isolated documents get the isolation headers.
- [x] T011 [US3] OVERSTORY-CITYHOST-R007.3 Implement and bind the test for Crossing the isolation boundary loads a new document.
- [ ] T012 [US3] OVERSTORY-CITYHOST-R007.4 Implement and bind the test for Browser proof: the city shares memory, and other pages are unchanged.
- [ ] T013 [US3] OVERSTORY-CITYHOST-R007 Prove the rollup through its child rows: The city page is cross-origin isolated, and no other page is (rollup).
- [x] T014 [US4] OVERSTORY-CITYHOST-R008 Implement and bind the test for Hard cutover: the moved code and specs leave overstory.
- [ ] T016 [US1] OVERSTORY-CITYHOST-R002.1 Implement and bind the test for The kit is fetched at build.
- [x] T017 [US1] OVERSTORY-CITYHOST-R002.2 Implement and bind the test for The engine's workers and engine files ship with the build.
- [x] T018 [US3] OVERSTORY-CITYHOST-R007.5 Implement and bind the test for Only the isolated page and worker scripts may compile WebAssembly.
- [ ] T015 [US1] OVERSTORY-CITYHOST-R009 Implement and bind the test for The host runs the city route against the sandbox Arbora with no mocks.
- [ ] T020 [US1] OVERSTORY-CITYHOST-R010 The web interface offers every function of the city that the desktop client offers.
  - Files: new: `e2e/city-functions.browser.ts`.
  - Outcome: The test must run the shared list against a disposable arbora, with and without sign-in.
  - Refusal triggers: n/a: the row states no refusal.
  - Accept: `e2e/city-functions.browser.ts::every function of the list works here`.
- [ ] T021 [US1] OVERSTORY-CITYHOST-R011 The city fills the screen, opens from one address and says when it can not draw.
  - Files: `src/apps/city/components/CityPage.tsx`.
  - Outcome: The test must open the page with and without a browser that can draw.
  - Refusal triggers: n/a: the row states no refusal.
  - Accept: `src/apps/city/__tests__/CityPage.test.tsx::fills the screen and says when it can not draw`.
