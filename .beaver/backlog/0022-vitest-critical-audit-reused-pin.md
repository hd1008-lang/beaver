---
id: "0022"
title: "vitest 3.2.4 pin flagged critical by npm audit (GHSA-5xrq-8626-4rwp) — affects both FE and backend templates"
status: open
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
treated as urgent.
