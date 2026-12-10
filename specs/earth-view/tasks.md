# OVERSTORY-EARTH — Implementation tasks

Governing spec: [spec.md](spec.md). Design: [plan.md](plan.md). Rows: [requirements.md](requirements.md).

Each task line reads `- [ ] T001 [P] [US1] <ID>-R012.4 description`. Tasks run producer first: a row's tasks follow the tasks of every row in its `Depends:` clause.

- [ ] T001 [P] [US1] OVERSTORY-EARTH-R001 The route literal in src/apps/earth/routes.ts.
- [ ] T002 [P] [US1] OVERSTORY-EARTH-R001 The surface in src/apps/earth/surface.ts.
- [ ] T003 [US1] OVERSTORY-EARTH-R001 Merge the route and surface into src/apps/index.ts and src/apps/surfaces.ts.
- [ ] T004 [P] [US1] OVERSTORY-EARTH-R002 The transport: WORLD_OPS, envelope schemas, fetch methods, EarthReply.
- [ ] T005 [P] [US3] OVERSTORY-EARTH-R003 The bundled Cesium loader, the earth-kit plugin and the Natural Earth II base layer.
- [ ] T006 [US2] OVERSTORY-EARTH-R004 The EarthPage: markers, list, census, honest states.
- [ ] T007 [P] [US1] OVERSTORY-EARTH-R001 Bound tests: routesApp, surface, transport, cesiumLoader.
- [ ] T008 [US2] OVERSTORY-EARTH-R002.1 Map UNKNOWN_OP to the not-served state and show it on the page.
- [ ] T009 [US3] OVERSTORY-EARTH-R004 The EarthPage render tests: the container, a throwing viewer, a failed chunk.
