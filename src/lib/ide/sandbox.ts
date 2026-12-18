// spec: OVERSTORY-IDE-R001.7
/**
 * The deliberately narrow, build-time posture for the anonymous IDE sandbox,
 * modelled on `src/lib/city-sandbox.ts`. Vite substitutes the flag at build time
 * and callers must opt in with exactly `1`, in a development build, on a
 * loopback host. It never applies to a served deployment.
 */
export function isIdeSandbox(
  value: string | undefined = import.meta.env.VITE_IDE_SANDBOX,
  hostname = typeof window === 'undefined' ? '' : window.location.hostname,
): boolean {
  return import.meta.env.DEV && value === '1' && ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
}

/** Only the IDE page may bypass the normal identity requirement locally. */
export function isAnonymousIdeSandboxRoute(routeId: string | undefined, enabled = isIdeSandbox()): boolean {
  return enabled && routeId === 'workspace.ide'
}
