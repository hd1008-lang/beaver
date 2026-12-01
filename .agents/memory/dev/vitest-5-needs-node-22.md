---
name: vitest-5-needs-node-22
description: Generated vitest 5.1.2 needs Node >= 22.12 (install crashes on Node 20); engines emitted only with Vitest; weekly-scaffold uses Node 22.
type: gotcha
keywords: [vitest, engines, node-22, pins, audit, backlog-0022]
updated: 2026-12-01
---

vitest 5.1.2 engines are `^22.12.0 || ^24.0.0 || >=26.0.0`; npm 10.8 on Node 20 crashes installing it. Hence `engines.node` is emitted
ONLY with Vitest (react-vite `VITEST`, backend `STANDARD`), menu text says "requires Node >= 22.12", and `.github/workflows/weekly-scaffold.yml`
runs Node 22 (its fixture selects Vitest); `ci.yml` and beaver's own engines stay on 20. vitest 3.2.7 and 4.x are NOT viable (tinypool
criticals / npm 10 `edgesOut` crash). A pin bump touches: react-vite + backend + chrome-extension package-json.ts, menu constants,
kit-setup.ts text, README.md, test/helpers/beaver-sections.md, then `regen-dogfood.ts` for AGENTS.md. Remaining dev-only audit highs in
router projects come from zod via @tanstack/router-vite-plugin.
