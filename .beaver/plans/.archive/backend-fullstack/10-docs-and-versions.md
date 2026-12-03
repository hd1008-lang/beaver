---
phase: 10
title: Docs — pinned versions table, feature specs, README
status: done
depends_on: [04, 05, 07]
---

## Goal

The new pinned versions are recorded through the regen pipeline (not by hand), and
`.beaver/docs/` gains real specs for the two new project types so the DOCS-FIRST rule has
something to hit.

## Steps

- [x] **Edit the versions table at `test/helpers/beaver-sections.md:84+`, then run
      `npx tsx test/helpers/regen-dogfood.ts`.** Do **NOT** hand-edit `AGENTS.md` — it is
      regen-managed and a manual edit fails `test/golden-dogfood.test.ts`.
- [x] Add these rows to the versions table in `test/helpers/beaver-sections.md:84-107`. They are
      exactly what the templates emit (checked against the code 2026-12-03). All of them were
      installed and built/tested green on 2026-12-03, locally and in weekly-scaffold run
      47140447035 (all 5 scaffold shapes + 2 docker-build jobs), so no registry re-check is
      needed. Note: that table currently has **no** vitest or @vitest/coverage-v8 row, so both
      are added here (the React + Vite template already emits them).
      | Package | Version to record | Source file |
      |---|---|---|
      | express | 5.2.1 | `src/scaffold/backend/templates/node/package-json.ts` |
      | cors | 2.8.6 | `src/scaffold/backend/templates/node/package-json.ts` |
      | @types/cors | 2.8.19 | `src/scaffold/backend/templates/node/package-json.ts` |
      | dotenv | 17.4.2 | `src/scaffold/backend/templates/node/package-json.ts` |
      | tsx | 4.23.11 | `src/scaffold/backend/templates/node/package-json.ts` |
      | @types/node | 22.20.1 | `src/scaffold/backend/templates/node/package-json.ts` |
      | @types/express | 5.0.6 | `src/scaffold/backend/templates/node/package-json.ts` |
      | supertest | 7.2.2 | `src/scaffold/backend/templates/node/package-json.ts` (with testing) |
      | @types/supertest | 7.2.1 | `src/scaffold/backend/templates/node/package-json.ts` (with testing) |
      | vitest | 5.1.2 | `src/scaffold/backend/templates/node/package-json.ts` (with testing); `src/scaffold/react-vite/templates/package-json.ts:50` |
      | @vitest/coverage-v8 | 5.1.2 | `src/scaffold/react-vite/templates/package-json.ts:51` |
      | go (go.mod directive) | 1.26.0 | `src/scaffold/backend/templates/go/go-mod.ts` |
      | github.com/gofiber/fiber/v3 | v3.7.0 | `src/scaffold/backend/templates/go/go-mod.ts` |
      | github.com/joho/godotenv | v1.5.1 | `src/scaffold/backend/templates/go/go-mod.ts` |
      | golang (Docker build image) | `golang:1.27-bookworm` | `src/scaffold/shared/docker.ts` |
      | node (Docker base image) | `node:22-bookworm-slim` | `src/scaffold/shared/docker.ts` |
      | alpine (Docker runtime image) | `alpine:3.20` | `src/scaffold/shared/docker.ts` |
      - typescript 5.8.3: **reuse** the existing row — no new row.
      - testify, google/uuid, standalone Go cors/logger/recover: **not added** — deliberate.
      Root `AGENTS.md`'s "Pinned Library Versions" section is the rendered copy of this table;
      it changes only through the regen run in the step above.
- [x] Verify the Docker base tags against current LTS/stable and record the checked values:
      `node:22-bookworm-slim`, `golang:1.27-bookworm`, `alpine:3.20`.
      ⚠️ **Evaluate bumping `alpine:3.20`:** last pushed 2026-04, while 3.23/3.24 are pushed
      2026-11 (checked 2026-11-29). If bumped, change `src/scaffold/shared/docker.ts` (image and
      R3c comment), the alpine assertion in `test/docker-filemap.test.ts`, its snapshot and R3c in
      `00-overview.md` together, and prove it with a real `docker build` + run. Otherwise record
      why not. R3c is kept either way: alpine with a shell, never distroless/scratch.
- [x] Delegate to the `docs-writer` agent: write
      `.beaver/docs/features/backend/backend.spec.en.md` from `.beaver/docs/_template.md`
      (cart fields, menu flow, Go/Node layouts, Repository contract, JSON store limits, Docker
      model, kit write-scopes).
- [x] Delegate to `docs-writer`: write `.beaver/docs/features/fullstack/fullstack.spec.en.md`
      covering the composition model (`prefix()`, `ai: 'NOT_USING'` suppression, root-file
      builders, the path-collision audit table, CORS + `VITE_API_URL` wiring).
- [x] After both specs exist, run `node .beaver/scripts/build-docs-index.mjs` and
      `node .beaver/scripts/lint-docs-frontmatter.mjs`. `INDEX.md` is generated — never edit
      it by hand.
- [x] Update the generated projects' own `README.md` text if the version/limits wording drifted
      from what Phases 04/05/07 emit (the single-process JSON-store limitation must appear in
      both the generated README and the generated `AGENTS.md`).
- [x] **Confirm the deferred backlog entry exists**: confirm
      `backlog/0021-mysql-repository-adapter.md` exists and is still accurate (it was filed
      from `00-overview.md` § "First-touch dev tasks"). Do this before the plan is archived;
      prose in archived plans is invisible to future agents.

## Verify

- [x] `npx tsx test/helpers/regen-dogfood.ts --check` reports 0 differing / 0 missing /
      0 orphaned.
- [x] `npm test` green — `test/golden-dogfood.test.ts` in particular (it is what catches a
      hand-edited `AGENTS.md`).
- [x] `git status --porcelain AGENTS.md` shows the file changed **only** as a result of the
      regen run, and its versions table matches `test/helpers/beaver-sections.md`.
- [x] `node .beaver/scripts/lint-docs-frontmatter.mjs` exits 0 and the two new specs appear in
      `.beaver/docs/INDEX.md` under `features/backend` and `features/fullstack`.
- [x] `node .beaver/scripts/validate-plans.mjs` exits 0 (no errors), and
      `node .beaver/scripts/validate-structure.mjs` exits 0 and reports agent memory within
      budget.
- [x] Every ⚠️ row above is resolved to a concrete verified version — no ⚠️ left in the
      committed table.

## Completion notes (2026-12-03)

- Table: 17 rows added to `test/helpers/beaver-sections.md` (typescript reused); `regen-dogfood.ts` rewrote only `AGENTS.md`; `--check` = 25 rendered / 0 differing / 0 missing / 0 orphaned. The embedded kit table changed too, so the `filemap-snapshots` "testing: full content" snapshot was updated.
- Docker tags verified on Docker Hub (2026-12-03): `node:22-bookworm-slim` (pushed 2026-11-24), `golang:1.27-bookworm` (pushed 2026-11-24). Alpine: 3.20 was last pushed 2026-04-17 (end of its support window); the current stable series is 3.24 (3.24.4, pushed 2026-11-08).
- Decision: **bumped `alpine:3.20` -> `alpine:3.24`** (minor tag, so it receives patch rebuilds). Changed together: `src/scaffold/shared/docker.ts` (image + R3c comment), `test/docker-filemap.test.ts`, the `docker-filemap` snapshot, R3c in `00-overview.md`, and the alpine table row (then regen). Only the Go runtime stage uses alpine; it still needs a shell, cp, chown and `apk add ca-certificates`. Plans 02/05 still mention 3.20 as history; left untouched.
- README step: generated README (Node, Go, fullstack) compared with phases 04/05/07 - no drift (Go 1.26 matches the pin; the single-process JSON-store limitation is in every README under "Database limitation" and in every generated `AGENTS.md` via the backend, Go and fullstack kit text). No template changes.
- Backlog `0021-mysql-repository-adapter.md` exists and is accurate (status open; the mysql menu row is still `disabled: true`).
- Alpine bump confirmed: 3.20 -> 3.24 (Docker Hub: 3.24 updated 2026-11-08, 3.20 last pushed 2026-04-17). Fullstack Go was run for real in Docker with alpine 3.24: health, auth, note create, and restart keeps data.
- Closed 2026-12-03: both docs-writer specs (`features/backend/backend.spec.en.md`, `features/fullstack/fullstack.spec.en.md`) are in INDEX.md; lint-docs-frontmatter, validate-plans and validate-structure exit 0; tsc/build 0, vitest 917/917, regen-dogfood --check 0/0/0; status set to `done`.

## Notes / risks

- Carries **R4**. This is the phase where pins get recorded permanently. The pins listed above
  were proven by the 2026-12-03 runs (local install/build/test and weekly-scaffold run
  47140447035), so the remaining risk is drift between the templates and the recorded table,
  or upstream breakage over time, which weekly-scaffold now catches.
- The versions table lives in **two** places by design: the source of truth
  `test/helpers/beaver-sections.md:84+`, and the rendered `AGENTS.md`. Only ever edit the
  first and regen.
- Spec gap note: no `.beaver/docs/features/backend/` or `.../fullstack/` spec existed when
  this plan was written — that is expected, and closing the gap is this phase's job, not a
  reason to have blocked the plan.
- This phase is tail work and independently parkable; parking it blocks nothing (though the
  plan should not be archived with the spec gap still open — file it as backlog if parked).

## Completion handoff

All phases done — this plan is ready to close. To finish:

1. Stage the changes. Phases 01-09 are already committed (last: 79f8ec9). Commit phase 10 as
   `docs: pin backend/fullstack versions and add feature specs`.
2. Commit.
3. Archive the plan: `git mv .beaver/plans/backend-fullstack/ .beaver/plans/.archive/backend-fullstack/`
4. Commit the archive move, e.g. `chore: archive plan backend-fullstack`.
5. Run a memory retro (`beaver-memory-retro` skill) on `.agents/memory/dev/MEMORY.md` and
   `.agents/memory/planner/MEMORY.md`, and confirm
   `node .beaver/scripts/validate-structure.mjs` stays within the memory budget.
