# OVERSTORY-IDE — Quickstart

The shortest path that shows the native IDE page working against a served stack.

1. Start a workspace host and arbora, then the built overstory host with the package installed: `pnpm install` and `pnpm build`.
2. Run the served proof: `pnpm exec playwright test -c e2e/ide-served.config.ts`.
3. The test `e2e/ide-served.spec.ts::served_journey_and_the_five_refusals` opens `/ide`, edits and saves a file, reviews one hunk and provokes the five refusals.
4. Run the unit proofs: `pnpm exec vitest run src/lib/ide src/components/ide` and `node --test scripts/ide-cutover.test.mjs`.
5. The sandbox view needs no stack: build with `VITE_IDE_SANDBOX=1` on a loopback host and open `/ide`.
