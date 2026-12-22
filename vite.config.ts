import { createReadStream, readdirSync, readFileSync, statSync } from 'node:fs'
import type { ServerResponse } from 'node:http'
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
          // A worker script needs the policy of the page that starts it; other scripts ignore it.
          if (/\.[jt]s$/.test(pathname)) response.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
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

/** Where the page looks for the city's physics and navigation engines, below its kit URL. */
const CITY_UPSTREAM = 'city-kit/upstream'

function cityUpstreamRoot(): string {
  return dirname(createRequire(import.meta.url).resolve('@knuckles-team/arbora-city/upstream/upstream.lock.json'))
}

/**
 * Serve the engine files of the arbora-city package at the kit URL the page
 * gives the engine (OVERSTORY-CITYHOST-R002.2): the build ships them and the
 * dev server answers the same paths from the installed package.
 */
export function cityUpstream(): Plugin {
  return {
    name: 'overstory:city-upstream',
    configureServer(server) {
      const root = cityUpstreamRoot()
      server.middlewares.use(`/${CITY_UPSTREAM}/`, (request, response, next) => {
        const file = join(root, decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname))
        if (!sendKitFile(root, file, response)) next()
      })
    },
    generateBundle() {
      const root = cityUpstreamRoot()
      for (const rel of kitFiles(root, '.')) {
        this.emitFile({
          type: 'asset',
          fileName: `${CITY_UPSTREAM}/${rel.split(sep).join('/')}`,
          source: readFileSync(join(root, rel)),
        })
      }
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

/** Answer one file below `root`; false when the path leaves it or names no file. */
function sendKitFile(root: string, file: string, response: ServerResponse): boolean {
  if (!file.startsWith(root + sep)) return false
  if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return false
  response.setHeader('Content-Type', KIT_CONTENT_TYPES[extname(file)] ?? 'application/octet-stream')
  createReadStream(file).pipe(response)
  return true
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
        if (!sendKitFile(root, join(root, pathname), response)) next()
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
    cityUpstream(),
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
  // The city's workers are ES modules that start workers of their own. The host gives a script named
  // `<name>.worker-<hash>.js` the headers an isolated page needs, so every worker keeps that name.
  worker: {
    format: 'es' as const,
    rolldownOptions: {
      output: {
        entryFileNames: (chunk: { name: string }) =>
          /\.worker\b/.test(chunk.name) ? 'assets/[name]-[hash].js' : 'assets/[name].worker-[hash].js',
      },
    },
  },
  // Pre-bundling moves the engine away from the worker file it names by relative URL.
  // Its renderer is pre-bundled instead, all entries together, so the page holds one copy of three.
  optimizeDeps: {
    exclude: ['@knuckles-team/arbora-city'],
    include: [
      'three',
      'three/tsl',
      'three/webgpu',
      'three/examples/jsm/controls/OrbitControls.js',
      'three/examples/jsm/environments/RoomEnvironment.js',
      'three/examples/jsm/libs/meshopt_decoder.module.js',
      'three/examples/jsm/loaders/GLTFLoader.js',
      'three/examples/jsm/loaders/KTX2Loader.js',
      'three/examples/jsm/tsl/display/BloomNode.js',
      'three/examples/jsm/tsl/display/FXAANode.js',
      'three/examples/jsm/utils/BufferGeometryUtils.js',
      'three/examples/jsm/utils/SkeletonUtils.js',
    ],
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
