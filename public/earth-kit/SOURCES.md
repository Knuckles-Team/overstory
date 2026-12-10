# SOURCES — provenance for the earth app

The earth app (`src/apps/earth/`, OVERSTORY-EARTH-R003) renders its globe with
CesiumJS, bundled into overstory's build, over the Natural Earth II imagery
that ships inside the CesiumJS kit. Everything the globe loads is served by
the overstory host from its own origin: no CDN, no third-party tile host and
no token. This file records every external source the app uses, per the
ecosystem's third-party-attribution convention (the same record
[`../city-kit/SOURCES.md`](../city-kit/SOURCES.md) keeps for the city kit).

## 1. Globe renderer: CesiumJS (npm, Apache-2.0)

- **Source:** the [`cesium`](https://www.npmjs.com/package/cesium) npm
  package ([CesiumJS](https://github.com/CesiumGS/cesium)), declared once in
  `package.json` and pinned by the lockfile.
- **How it ships:** the library is bundled as a lazy chunk on the earth
  route. Its static kit (workers, bundled third-party libraries, assets and widgets) is
  copied unmodified into the build under `earth-kit/cesium/` by the
  `earthKitCesium` plugin in `vite.config.ts`.
- **License:** Apache License 2.0. CesiumJS is Copyright Cesium GS, Inc. and
  contributors. The build ships the package's `LICENSE.md` (which carries
  the third-party notices of the bundled kit) as
  `earth-kit/cesium/LICENSE.md`, beside the redistributed files.
- **Ion:** the page never reads or sets a Cesium ion token and uses no ion
  service; the geocoder and the base-layer picker are off.

## 2. Imagery: Natural Earth II (public domain)

- **Source:** the Natural Earth II tile set shipped inside the CesiumJS kit
  (`Assets/Textures/NaturalEarthII`), derived from
  [Natural Earth](https://www.naturalearthdata.com/) raster data.
- **License:** public domain ([Natural Earth terms of use](https://www.naturalearthdata.com/about/terms-of-use/)):
  free to use, modify and redistribute without permission.
- **Attribution (rendered):** `Natural Earth II imagery (public domain),
  naturalearthdata.com`, shown by Cesium's credit display. Natural Earth
  asks for no credit; the app gives it anyway.
