# OVERSTORY-DASH tasks

Producer first.

- [x] T001 OVERSTORY-DASH-R001 Dashboard document model. Touches `src/lib/dashboards/model.ts`.
- [x] T002 OVERSTORY-DASH-R002 Table, line, bar and KPI panels. Touches `src/components/dashboards/PanelBody.tsx`.
- [x] T003 OVERSTORY-DASH-R003 Pie, map and graph panels. Touches `src/components/dashboards/PanelBody.tsx`.
- [x] T004 OVERSTORY-DASH-R004 UQL panel queries through arbora. Touches `src/lib/dashboards/query.ts`.
- [x] T005 OVERSTORY-DASH-R005 Natural-language, fleet.call and EG panel queries. Touches `src/lib/dashboards/query.ts`.
- [x] T006 OVERSTORY-DASH-R006 Hand-built dashboards. Touches `src/components/dashboards/DashboardsView.tsx`.
- [x] T007 OVERSTORY-DASH-R007 WebMCP dashboard tools. Touches `src/lib/dashboards/tools.ts`.
- [x] T008 OVERSTORY-DASH-R008 Visible and undoable agent edits. Touches `src/lib/dashboards/history.ts`.
- [x] T009 OVERSTORY-DASH-R009 Confirmed destructive agent changes. Touches `src/lib/dashboards/tools.ts`.
- [x] T010 OVERSTORY-DASH-R010 Save through arbora as catalog assets. Touches `src/lib/dashboards/store.ts`.
- [x] T011 OVERSTORY-DASH-R011 Local fallback marked pending. Touches `src/lib/dashboards/store.ts`.
- [x] T012 OVERSTORY-DASH-R012 Ownership and sharing. Touches `src/components/dashboards/ShareDialog.tsx`.
- [x] T013 OVERSTORY-DASH-R013 Refresh, parameters and filters. Touches `src/lib/dashboards/params.ts`.
- [x] T014 OVERSTORY-DASH-R014 Accessible and themed panels. Touches `src/components/dashboards/ChartSvg.tsx`.
- [x] T015 OVERSTORY-DASH-R015 Dashboards route wiring. Touches `src/lib/nav-registry.ts`.
- [x] T016 OVERSTORY-DASH-R016 Catalog browse and search page. Touches `src/components/dashboards/CatalogPage.tsx`.
- [ ] T017 [US1] OVERSTORY-DASH-R017 Show the running agents.
  - Files: new: `src/components/dashboards/FleetPanel.tsx`, new: `src/components/dashboards/__tests__/FleetPanel.test.tsx`.
  - Outcome: The test must show three agents, use each control once, and show an empty fleet, a refusal and a gateway that does not answer.
  - Refusal triggers: n/a: the row states no refusal.
  - Accept: `pytest src/components/dashboards/__tests__/FleetPanel.test.tsx::shows every agent once and controls it by one call -q`.
- [ ] T312 [US1] OVERSTORY-DASH-R018 The dashboard pages are the app pages. Size: L, 1 PR, 12 hours.
- [ ] T313 [US1] OVERSTORY-DASH-R019 All block kinds, linked values and own records. Size: L, 1 PR, 12 hours.
- [ ] T314 [US1] OVERSTORY-DASH-R020 Each block tells its own state. Size: M, 1 PR, 6 hours.
- [ ] T315 [US1] OVERSTORY-DASH-R021 Publish, share, take back, export and import. Size: M, 1 PR, 6 hours.
- [ ] T318 [US1] OVERSTORY-DASH-R022 Each open app is wired to WebMCP. Size: L, 1 PR, 12 hours.
- [ ] T319 [US1] OVERSTORY-DASH-R023 The adapter follows the present WebMCP draft. Size: S, 1 PR, 4 hours.
