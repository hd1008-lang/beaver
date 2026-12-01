---
id: "0029"
title: "react-vite: npm audit dev-dependency findings from TanStack Router (zod) and ESLint (minimatch) pins"
status: open
source: conversation
severity: low
created: 2026-12-01
---

## Symptom

Measured 2026-12-01 in a generated FSD project (router + zustand + query + tailwind + ESLint + Vitest; Node 22.20.0, npm 10.9.3), after the vitest 5.1.2 / vite 6.4.6 bumps from [[.beaver/backlog/0022-vitest-critical-audit-reused-pin.md]]: `npm audit` reports 11 findings (7 moderate, 4 high). `npm audit --omit=dev` reports 0, so every finding is dev-dependency only.

- **TanStack Router selected: 4 high.** `zod` < 4.6.6 (GHSA-mrhx-c7xc-m3w5, memory exhaustion; installed 3.25.76) via `@tanstack/router-generator` <- `@tanstack/router-plugin` <- direct devDependency `@tanstack/router-vite-plugin` 1.144.0. npm suggests `@tanstack/router-vite-plugin` 1.167.50.
- **ESLint selected: 7 moderate.** `minimatch` via `@typescript-eslint/typescript-estree` under direct devDependency `typescript-eslint` 8.26.0 (and its sub-packages). npm suggests `typescript-eslint` 8.74.0.

Pins live in:
- `src/scaffold/react-vite/templates/package-json.ts` (`@tanstack/react-router` line 10, `@tanstack/router-devtools` line 29, `@tanstack/router-vite-plugin` line 30, `typescript-eslint` line 46).
- `src/scaffold/chrome-extension/templates/package-json.ts:38` also pins `typescript-eslint` 8.26.0, so the ESLint finding very likely applies there too (not measured).
- Version tables: `test/helpers/beaver-sections.md`, `README.md`, `AGENTS.md` (generated, do not hand-edit; regenerate with `npx tsx test/helpers/regen-dogfood.ts`) and `.beaver/docs/features/react-vite/react-vite.spec.en.md`.

## Tried

Nothing; only measured. Neither suggested version (`@tanstack/router-vite-plugin` 1.167.50, `typescript-eslint` 8.74.0) was installed or built against.

## Why parked

Separate from 0022. The three router packages (`@tanstack/react-router`, `@tanstack/router-devtools`, `@tanstack/router-vite-plugin`, all 1.144.0) must move together, and a jump to a newer release can change generated `routeTree.gen.ts` / build behaviour (see [[.beaver/backlog/0019-router-fixture-build-order.md]]). The typescript-eslint bump needs a lint rerun against the generated ESLint config. Practical risk is low (dev-only, `--omit=dev` clean).

## Suggested direction

Bump the three router packages together to the same compatible release, and bump `typescript-eslint`; update all pin locations above in one change. Then install with npm 10 on Node 20 and Node 22 (Vitest-enabled projects need Node >= 22.12), and build, lint, test and `npm audit` FSD and BPR, each with and without the router. Also audit chrome-extension + ESLint (not measured). Related: [[.beaver/backlog/0022-vitest-critical-audit-reused-pin.md]].
