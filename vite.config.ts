import { createReadStream, readdirSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, join, sep } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import tsconfigPaths from 'vite-tsconfig-paths'
import { projectSpaRouteManifest, readRouteRegistry } from './scripts/site-route-registry.mjs'

const BACKEND_DEV_SERVER_PORT = process.env.BACKEND_PORT ?? 38001

/**
 * The dev server gives the isolated routes (OVERSTORY-CITYHOST-R007.3) the
 * same headers the host gives them: the opener and embedder policies on the
 * page, and a same-origin resource policy on everything else so the isolated
 * page can load it. The isolated list is the one the build manifest holds.
 */
function cityIsolationHeaders(): Plugin {
  return {
    name: 'city-isolation-headers',
    async configureServer(server) {
      const isolated = new Set(projectSpaRouteManifest(await readRouteRegistry(import.meta.dirname)).isolated_routes)
      server.middlewares.use((request, response, next) => {
        const pathname = new URL(request.url ?? '/', 'http://localhost').pathname
        if (isolated.has(pathname)) {
          response.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
          response.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
        } else {
          response.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
        }
        next()
      })
    },
  }
}

/** Where the arbora-city package publishes the operations the city may call. */
const CITY_OPERATIONS_EXPORT = '@knuckles-team/arbora-city/source/operations.json'

/**
 * Ship the package's operation list beside `index.html` as
 * `city-operations.json`, the host gateway's allowlist
 * (OVERSTORY-CITYHOST-R002, R006). A build without it fails.
 */
export function cityOperations(): Plugin {
  return {
    name: 'overstory:city-operations',
    apply: 'build',
    generateBundle() {
      let source: Buffer
      try {
        const path = createRequire(import.meta.url).resolve(CITY_OPERATIONS_EXPORT)
        source = readFileSync(path)
      } catch (error) {
        throw new Error('arbora-city operations.json not found', { cause: error })
      }
      this.emitFile({ type: 'asset', fileName: 'city-operations.json', source })
    },
  }
}

/** Where the host serves the CesiumJS kit (OVERSTORY-EARTH-R003). */
const EARTH_KIT_CESIUM = 'earth-kit/cesium'

/** The CesiumJS kit folders the bundled renderer reads at runtime. */
const CESIUM_KIT_DIRS = ['Workers', 'ThirdParty', 'Assets', 'Widgets'] as const

const KIT_CONTENT_TYPES: Record<string, string> = {
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.css': 'text/css',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.md': 'text/markdown',
}

function cesiumBuildRoot(): string {
  return join(dirname(createRequire(import.meta.url).resolve('cesium/package.json')), 'Build', 'Cesium')
}

function kitFiles(root: string, dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = join(dir, entry.name)
    return entry.isDirectory() ? kitFiles(root, rel) : [rel]
  })
}

/**
 * Serve the CesiumJS kit from overstory's own origin (OVERSTORY-EARTH-R003):
 * the build ships the kit folders and the CesiumJS license beside the app as
 * `earth-kit/cesium/`, and the dev server answers the same paths from the
 * installed package. No page loads the renderer or its imagery from a CDN.
 */
export function earthKitCesium(): Plugin {
  return {
    name: 'overstory:earth-kit-cesium',
    configureServer(server) {
      const root = cesiumBuildRoot()
      server.middlewares.use(`/${EARTH_KIT_CESIUM}/`, (request, response, next) => {
        const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
        const file = join(root, pathname)
        if (!file.startsWith(root + sep)) return next()
        try {
          if (!statSync(file).isFile()) return next()
        } catch {
          return next()
        }
        response.setHeader('Content-Type', KIT_CONTENT_TYPES[extname(file)] ?? 'application/octet-stream')
        createReadStream(file).pipe(response)
      })
    },
    generateBundle() {
      const root = cesiumBuildRoot()
      const files = [...CESIUM_KIT_DIRS.flatMap((dir) => kitFiles(root, dir)), 'LICENSE.md']
      for (const rel of files) {
        const source = rel === 'LICENSE.md' ? join(root, '..', '..', rel) : join(root, rel)
        this.emitFile({
          type: 'asset',
          fileName: `${EARTH_KIT_CESIUM}/${rel.split(sep).join('/')}`,
          source: readFileSync(source),
        })
      }
    },
  }
}

/** The one ES module every `import 'react'` of a build resolves to. */
const REACT_MODULE = '\0overstory:react'

/**
 * Give React one ES module (OVERSTORY-RELEASE-R001.2). React ships CommonJS
 * only, and the bundler wraps it twice: once for importers that Node reads as
 * ES modules and once for the rest. Which copy a module used changed between
 * runs, so the same tree gave different chunk hashes. With one module there is
 * one copy. A `require('react')` still gets React itself.
 */
export function singleReactModule(): Plugin {
  const react = createRequire(import.meta.url).resolve('react')
  return {
    name: 'overstory:single-react-module',
    apply: 'build',
    enforce: 'pre',
    resolveId(source, importer, options) {
      if (source !== 'react' || importer === REACT_MODULE) return null
      return (options as { kind?: string }).kind === 'require-call' ? null : REACT_MODULE
    },
    load(id) {
      if (id !== REACT_MODULE) return null
      const names = Object.keys(createRequire(import.meta.url)('react') as object).filter((name) =>
        /^[A-Za-z]\w*$/.test(name),
      )
      return [
        `import React from ${JSON.stringify(react)}`,
        'export default React',
        ...names.map((name) => `export const ${name} = /* @__PURE__ */ (() => React.${name})()`),
      ].join('\n')
    },
  }
}

export default defineConfig(() => ({
  plugins: [
    singleReactModule(),
    react(),
    tailwindcss(),
    tsconfigPaths({ root: import.meta.dirname }),
    cityIsolationHeaders(),
    cityOperations(),
    earthKitCesium(),
  ],
  // The SPA is mounted at the origin root. Relative assets resolve beneath
  // /workspace/ on a cold nested-route entry. Explicit Vite --base overrides
  // remain available for deployments that host assets beneath another prefix.
  base: '/',
  // The server swaps this placeholder for a per-response CSP nonce (src/lib/csp-nonce.ts).
  html: { cspNonce: 'OVERSTORY_CSP_NONCE' },
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  build: {
    // BUG-PE-062: `agent/overstory/dist` is the LIVE, NFS-mounted
    // production artifact -- vite empties `outDir` and writes files into
    // it over the whole build, `index.html` last, so building straight
    // into that path let any interrupted build (Ctrl-C, OOM, a `git push`
    // cut off mid pre-push hook) serve a headless dashboard to every user
    // (confirmed live twice in one day). Build into a staging directory
    // instead; `scripts/publish-dist.mjs` (run as the last step of `pnpm
    // build`) verifies the staged build is complete and swaps it into
    // `dist` atomically. Never point this at `dist` directly -- see that
    // script's header for why.
    outDir: 'agent/overstory/dist.tmp',
    emptyOutDir: true,
    assetsDir: 'assets',
  },
  server: {
    port: 9000,
    proxy: {
      '/api': {
        target: `http://localhost:${BACKEND_DEV_SERVER_PORT}/`,
        changeOrigin: true,
      },
      '/acp': {
        target: `http://localhost:${BACKEND_DEV_SERVER_PORT}/`,
        changeOrigin: true,
      },
      '/ws/browser-control': {
        target: `ws://localhost:${BACKEND_DEV_SERVER_PORT}/`,
        changeOrigin: true,
        ws: true,
      },
    },
  },
}))
