/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

/**
 * Plugin to intercept ALL arbora-city imports before Vite tries to resolve
 * them in node_modules (where the package IS installed but we want the mock).
 */
function arboraCityMocksPlugin() {
  return {
    name: 'arbora-city-mocks',
    enforce: 'pre' as const,
    resolveId(id: string) {
      if (id === '@knuckles-team/arbora-city/engine' ||
          id === '@knuckles-team/arbora-city/source' ||
          id === '@knuckles-team/arbora-city/engine/city.css') {
        return '\0arbora-city:' + id
      }
    },
    load(id: string) {
      if (id.startsWith('\0arbora-city:')) {
        const actual = id.replace('\0arbora-city:', '')
        if (actual.endsWith('.css')) return ''
        if (actual === '@knuckles-team/arbora-city/engine') {
          return `
            const _calls = []
            export function mountCity(_c, _o) {
              _calls.push({ c: _c, o: _o })
              return { dispatch: () => true, getState: () => ({}), getPerf: () => ({ fps: 60, drawCalls: 0, frameTime: 0, heapDelta: 0 }), dispose: () => {} }
            }
            export const _mountCalls = _calls
          `
        }
        if (actual === '@knuckles-team/arbora-city/source') {
          return `
            export function createArboraSource(_t) {
              return { kind: 'arbora', capabilities: { events: true, presence: true, control: true }, close: () => {} }
            }
            export function createDemoSource(_o) {
              return { kind: 'demo', capabilities: { events: true, presence: false, control: false }, close: () => {} }
            }
          `
        }
      }
    },
  }
}

export default defineConfig({
  plugins: [arboraCityMocksPlugin(), react()],
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.venv/**',
      'e2e/**',
    ],
    environmentOptions: {
      jsdom: {
        url: 'http://localhost',
      },
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      exclude: [
        'node_modules/',
        'src/__tests__/',
        '**/*.test.ts',
        '**/*.test.tsx',
        '**/*.spec.ts',
        '**/*.spec.tsx',
        '**/dist/',
        '**/coverage/',
        '**/types/',
        '**/*.config.*',
        '**/vite.config.*',
      ],
      include: ['src/**/*.{ts,tsx}'],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 85,
        statements: 90,
      },
    },
    setupFiles: ['./src/__tests__/setup.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
    dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
  },
})
