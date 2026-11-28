import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tsconfigPaths from 'vite-tsconfig-paths'

const BACKEND_DEV_SERVER_PORT = process.env.BACKEND_PORT ?? 38001

/**
 * Copy the package's operations.json to the build output so the Python
 * gateway can read it at startup.
 */
function cityOperations() {
  return {
    name: 'city-operations',
    generateBundle(_options, bundle) {
      const fs = require('fs')
      const path = require('path')
      const outDir = this.meta?.config?.build?.outDir || 'agent/overstory/dist.tmp'

      // Find the operations.json from the arbora-city package.
      let srcPath: string | null = null
      const pkgPaths = [
        path.join(process.cwd(), 'node_modules', '@knuckles-team', 'arbora-city', 'dist', 'source', 'operations.json'),
        path.join(process.cwd(), 'node_modules', 'arbora-city', 'dist', 'source', 'operations.json'),
      ]
      for (const p of pkgPaths) {
        if (fs.existsSync(p)) {
          srcPath = p
          break
        }
      }

      if (!srcPath) {
        console.error('ERROR: arbora-city operations.json not found')
        // Fail the build if the source file is missing.
        throw new Error('arbora-city operations.json not found')
      }

      const destPath = path.join(outDir, 'city-operations.json')
      fs.copyFileSync(srcPath, destPath)
      bundle['city-operations.json'] = {
        fileName: 'city-operations.json',
        source: fs.readFileSync(srcPath, 'utf-8'),
        type: 'asset' as const,
      }
    },
  }
}

/**
 * Dev server plugin that adds cross-origin isolation headers to HTML
 * responses for routes listed in the SPA route manifest's ``isolated_routes``.
 *
 * Reads ``isolated_routes`` from ``public/spa-routes.json`` (schema version 2)
 * and adds COOP and COEP headers to matching HTML responses.
 */
function cityIsolationHeaders() {
  let isolatedPatterns: string[] = []

  return {
    name: 'city-isolation-headers',
    async configureServer(server) {
      // Try to read the SPA route manifest.
      try {
        const fs = await import('fs')
        const manifestPath = path.join(process.cwd(), 'public', 'spa-routes.json')
        if (fs.existsSync(manifestPath)) {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
          if (Array.isArray(manifest.isolated_routes)) {
            isolatedPatterns = manifest.isolated_routes
          }
        }
      } catch {
        // Manifest not yet generated; isolated_routes will be empty.
      }

      server.middlewares.use(async (req, res, next) => {
        const pathname = req.url || '/'
        const isHtml =
          req.headers.accept?.includes('text/html') ||
          pathname.endsWith('.html')

        if (isHtml && _matchesPathPatterns(pathname, isolatedPatterns)) {
          res.setHeader('cross-origin-opener-policy', 'same-origin')
          res.setHeader('cross-origin-embedder-policy', 'require-corp')
        }

        // CORP for assets and city-kit.
        if (pathname.startsWith('/assets/') || pathname.startsWith('/city-kit/')) {
          res.setHeader('cross-origin-resource-policy', 'same-origin')
        }

        // CORP + COEP for worker JS.
        const workerMatch = pathname.match(/^\/assets\/[^/]+\.worker-[A-Za-z0-9_-]+\.js$/)
        if (workerMatch) {
          res.setHeader('cross-origin-embedder-policy', 'require-corp')
          res.setHeader('cross-origin-resource-policy', 'same-origin')
        }

        next()
      })
    },
  }
}

import { join as path } from 'path'

function _matchesPathPatterns(pathname: string, patterns: string[]): boolean {
  for (const pattern of patterns) {
    if (pathname === pattern || pathname.startsWith(pattern + '/')) {
      return true
    }
  }
  return false
}

export default defineConfig(() => ({
  plugins: [react(), tailwindcss(), tsconfigPaths({ root: import.meta.dirname }), cityOperations(), cityIsolationHeaders()],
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
