import { fileURLToPath } from 'node:url'
import { mergeConfig, type UserConfig } from 'vite'
import base from '../../../vite.config'

const stub = `http://127.0.0.1:${process.env.IDE_STUB_PORT ?? '39200'}/`

/** The app's own config with `/api` and `/auth` sent to the arbora served-operations stub. */
export default mergeConfig((base as unknown as () => UserConfig)(), {
  root: fileURLToPath(new URL('../../..', import.meta.url)),
  server: {
    proxy: {
      '/api': { target: stub, changeOrigin: true, ws: true },
      '/auth': { target: stub, changeOrigin: true },
      '/__stub': { target: stub, changeOrigin: true },
    },
  },
}) as UserConfig
