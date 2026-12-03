import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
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

export default defineConfig(() => ({
  plugins: [react(), tailwindcss(), tsconfigPaths({ root: import.meta.dirname }), cityIsolationHeaders(), cityOperations()],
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
