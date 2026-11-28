# OVERSTORY-CITYHOST — Quickstart

The shortest path that shows the city host working on the sandbox stack.

1. Start the stack in the arbora repository: `uv run arbora-sandbox up`.
2. Drive a scenario: `uv run arbora-sandbox drive outage`.
3. Run the browser proof: `pnpm exec playwright test -c e2e/city-sandbox-stack.config.ts`.
4. The scenario `e2e/city-sandbox-stack.browser.ts::scenario_events_appear_in_the_city_on_the_sandbox_stack` reads the city state through the WebMCP tools.
5. Stop the stack: `uv run arbora-sandbox down`.
