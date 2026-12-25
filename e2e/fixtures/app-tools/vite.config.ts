import { fileURLToPath } from 'node:url'
import { mergeConfig, type UserConfig } from 'vite'
import base from '../../../vite.config'

const target = 'http://127.0.0.1:39102'

// The harness page, served in front of the web interface of `host.py`. The proxy
// presents its requests as the ones of that page, with the token of its person.
const proxied = {
  target,
  changeOrigin: true,
  configure: (proxy: {
    on: (event: string, handler: (req: { setHeader: (n: string, v: string) => void }) => void) => void
  }) =>
    proxy.on('proxyReq', (req) => {
      req.setHeader('origin', target)
      req.setHeader('authorization', 'Bearer sample-person')
    }),
}

export default mergeConfig((base as unknown as () => UserConfig)(), {
  root: fileURLToPath(new URL('../../..', import.meta.url)),
  server: { proxy: { '/api': proxied } },
}) as UserConfig
