/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Explicit, local-only no-auth posture for the IDE sandbox (the in-memory demo workspace). */
  readonly VITE_IDE_SANDBOX?: string
  /** Explicit, local-only no-auth posture for the city design sandbox. */
  readonly VITE_CITY_SANDBOX?: string
}
