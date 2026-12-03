---
id: "0022"
title: "vitest 3.2.4 pin flagged critical by npm audit (GHSA-5xrq-8626-4rwp) — affects both FE and backend templates"
status: resolved
source: plans/backend-fullstack/04-backend-node.md
severity: low
created: 2026-08-09
---

## Symptom

`npm install` inside a scaffolded backend project with `testing: 'STANDARD'` reports:

```
vitest  <3.2.6
Severity: critical
When Vitest UI server is listening, arbitrary file can be read and executed
- https://github.com/advisories/GHSA-5xrq-8626-4rwp
fix available via `npm audit fix --force`
Will install vitest@3.2.7, which is outside the stated dependency range
```

`vitest: '3.2.4'` is pinned in
`src/scaffold/backend/templates/node/package-json.ts`, reused verbatim from the
existing FE pin at `src/scaffold/react-vite/templates/package-json.ts:50` per
`plans/backend-fullstack/00-overview.md`'s explicit "reuse to avoid the two fullstack
halves drifting" decision — so this pre-dates Phase 04 and affects every scaffolded
project with Vitest testing enabled (react-vite, backend, and future fullstack), not
just the backend template.

Update 2026-11-29: `npm audit` in the Backend Node fixtures (JWT/STANDARD and
NOT_USING/STANDARD) reported 3 findings in the `vitest` 3.2.4 dependency tree: 2 critical
in `tinypool` (GHSA-5gmw-xhrv-c9v3 and GHSA-85c8-ppgw-ccpr) and 1 moderate in
`@vitest/mocker`. `npm audit --omit=dev` is clean (dev dependency only), and npm suggests
`vitest` 3.2.7. The GHSA above and the "practical risk" reasoning in this entry concern the
Vitest UI server; that reasoning was not re-evaluated for these new advisories.

## Tried

N/A — discovered during Phase 04 end-to-end verification (`npm install` on the
`auth: 'JWT', testing: 'STANDARD'` fixture), not a blocker for that phase: build and
`test:run` both pass regardless of the audit warning, since the vulnerable surface
(the Vitest UI dev server, `vitest --ui`) is never started by any generated script
(`test`/`test:run` only run `vitest`/`vitest run`).

## Why parked

Out of scope for Phase 04 — bumping the pin is a repo-wide version-table change
(`test/helpers/beaver-sections.md:84+`), and `plans/backend-fullstack/00-overview.md`
explicitly assigns pinned-version changes to Phase 10 (`docs-and-versions`). Changing
just the backend template's pin here would reintroduce the exact drift the "reuse"
decision was meant to prevent.

## Suggested direction

Bump the shared `vitest` pin to `3.2.7` (or newer patch that resolves
GHSA-5xrq-8626-4rwp) in both `src/scaffold/react-vite/templates/package-json.ts` and
`src/scaffold/backend/templates/node/package-json.ts` together, plus
`test/helpers/beaver-sections.md`'s versions table, then regenerate
(`npx tsx test/helpers/regen-dogfood.ts`). Practical risk today is low (no generated
script starts the Vitest UI server), so this can ride with Phase 10 rather than being
treated as urgent. After the bump, rerun `npm audit` in a react-vite and a backend fixture.

## Resolution

Resolved 2026-12-01. Pins bumped in the react-vite, backend Node and chrome-extension templates, the menu labels, the kit-setup text, `README.md` and `test/helpers/beaver-sections.md` (AGENTS.md regenerated with `regen-dogfood.ts`): `vitest` and `@vitest/coverage-v8` 3.2.4 -> 5.1.2, `vite` 6.4.3 -> 6.4.6 (stays on 6.x), `@playwright/test` 1.52.0 -> 1.55.1.

Measurements (2026-12-01):
- vitest 3.2.7 still leaves 2 critical (`tinypool`) + 1 moderate in a backend project, so it does not fix this entry.
- vitest 4.1.12 crashes npm 10 (`edgesOut`).
- vitest 5.1.2 gives 0 findings on Node 22 / npm 10.9.3, but its install crashes on Node 20.20.2 / npm 10.8.2. Its engines are `^22.12.0 || ^24.0.0 || >=26.0.0`, so a generated `package.json` now carries that `engines.node` only when Vitest is selected (react-vite `VITEST`, backend `STANDARD`), and both menu descriptions and the README say "requires Node >= 22.12". beaver itself stays on Node >= 20; `weekly-scaffold.yml` uses Node 22 because its fixture selects Vitest (`ci.yml` stays on 20).
- vite 6.4.6 and playwright 1.55.1 clear their high findings.
- No vitest.config/setup/API change was needed; `npm run test:run` and `npm run coverage` pass in FSD and BPR projects and the backend `test:run` passes.

Plan note: `.beaver/plans/backend-fullstack/10-docs-and-versions.md` still lists vitest 3.2.4 in its table; phase 10 must use 5.1.2.

Still open elsewhere (not part of this entry): a react-vite project with TanStack Router reports 4 high findings from `zod` < 4.6.6 via `@tanstack/router-vite-plugin` (dev-only; `npm audit --omit=dev` is clean).
