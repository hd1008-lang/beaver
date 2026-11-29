---
phase: 10
title: Docs — pinned versions table, feature specs, README
status: pending
depends_on: [04, 05, 07]
---

## Goal

The new pinned versions are recorded through the regen pipeline (not by hand), and
`.beaver/docs/` gains real specs for the two new project types so the DOCS-FIRST rule has
something to hit.

## Steps

- [ ] **Edit the versions table at `test/helpers/beaver-sections.md:84+`, then run
      `npx tsx test/helpers/regen-dogfood.ts`.** Do **NOT** hand-edit `AGENTS.md` — it is
      regen-managed and a manual edit fails `test/golden-dogfood.test.ts`.
- [ ] Rows to add, with the confidence flags from the design doc resolved to real verified
      pins before writing them down. **The implemented Node pins differ from this design table:**
      `src/scaffold/backend/templates/node/package-json.ts` has express 5.2.1, cors 2.8.6,
      dotenv 17.4.2, tsx 4.23.11, @types/node 22.20.1, @types/express 5.0.6, @types/cors 2.8.19,
      supertest 7.2.2, @types/supertest 7.2.1 (typescript 5.8.3 and vitest 3.2.4 match). Record
      what the templates emit, not the design values. The Go rows follow the Phase 05 decision
      of 2026-11-29; copy them from the emitted `go.mod` and `docker.ts`.
      | Package | Design pin | Action |
      |---|---|---|
      | typescript | 5.8.3 | **reuse** the existing row — no new row |
      | vitest | 3.2.4 | **reuse** the existing FE pin — no new row |
      | tsx | 4.21.0 | add (high confidence) |
      | cors / @types/cors | 2.8.5 / 2.8.17 | add; verify the `@types` patch |
      | express | 5.1.0 | ⚠️ **verify** — the reference `translate` repo uses 4.21.2 |
      | @types/express | match express major | ⚠️ verify |
      | dotenv | 16.4.7 | ⚠️ verify (17.x exists) |
      | supertest / @types/supertest | 7.x / 6.0.3 | ⚠️ verify patch |
      | @types/node | 22.x | ⚠️ verify — must match the Docker base tag |
      | go (go.mod directive) | 1.26.0 | add — must not exceed the toolchain in `golang:1.27-bookworm` |
      | golang (Docker build image) | `golang:1.27-bookworm` | add |
      | github.com/gofiber/fiber/v3 | v3.7.0 | add (replaces v2: deprecated upstream) |
      | github.com/joho/godotenv | v1.5.1 | add (high confidence) |
      | testify, google/uuid, standalone Go cors/logger/recover | — | **not added** — deliberate |
- [ ] Verify the Docker base tags against current LTS/stable and record the checked values:
      `node:22-bookworm-slim`, `golang:1.27-bookworm`, `alpine:3.20`.
      ⚠️ **Evaluate bumping `alpine:3.20`:** last pushed 2026-04, while 3.23/3.24 are pushed
      2026-11 (checked 2026-11-29). If bumped, change `src/scaffold/shared/docker.ts` (image and
      R3c comment), the alpine assertion in `test/docker-filemap.test.ts`, its snapshot and R3c in
      `00-overview.md` together, and prove it with a real `docker build` + run. Otherwise record
      why not. R3c is kept either way: alpine with a shell, never distroless/scratch.
- [ ] Delegate to the `docs-writer` agent: write
      `.beaver/docs/features/backend/backend.spec.en.md` from `.beaver/docs/_template.md`
      (cart fields, menu flow, Go/Node layouts, Repository contract, JSON store limits, Docker
      model, kit write-scopes).
- [ ] Delegate to `docs-writer`: write `.beaver/docs/features/fullstack/fullstack.spec.en.md`
      covering the composition model (`prefix()`, `ai: 'NOT_USING'` suppression, root-file
      builders, the path-collision audit table, CORS + `VITE_API_URL` wiring).
- [ ] After both specs exist, run `node .beaver/scripts/build-docs-index.mjs` and
      `node .beaver/scripts/lint-docs-frontmatter.mjs`. `INDEX.md` is generated — never edit
      it by hand.
- [ ] Update the generated projects' own `README.md` text if the version/limits wording drifted
      from what Phases 04/05/07 emit (the single-process JSON-store limitation must appear in
      both the generated README and the generated `AGENTS.md`).
- [ ] **Confirm the deferred backlog entry exists**: confirm
      `backlog/0021-mysql-repository-adapter.md` exists and is still accurate (it was filed
      from `00-overview.md` § "First-touch dev tasks"). Do this before the plan is archived;
      prose in archived plans is invisible to future agents.

## Verify

- [ ] `npx tsx test/helpers/regen-dogfood.ts --check` reports 0 differing / 0 missing /
      0 orphaned.
- [ ] `npm test` green — `test/golden-dogfood.test.ts` in particular (it is what catches a
      hand-edited `AGENTS.md`).
- [ ] `git status --porcelain AGENTS.md` shows the file changed **only** as a result of the
      regen run, and its versions table matches `test/helpers/beaver-sections.md`.
- [ ] `node .beaver/scripts/lint-docs-frontmatter.mjs` exits 0 and the two new specs appear in
      `.beaver/docs/INDEX.md` under `features/backend` and `features/fullstack`.
- [ ] `node .beaver/scripts/validate-plans.mjs` exits 0 (no errors), and
      `node .beaver/scripts/validate-structure.mjs` exits 0 and reports agent memory within
      budget.
- [ ] Every ⚠️ row above is resolved to a concrete verified version — no ⚠️ left in the
      committed table.

## Notes / risks

- Carries **R4**. This is the phase where wrong pins get baked in permanently. Every ⚠️ row
  must be checked against the registry (npm / Go module proxy), not assumed.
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

1. Stage the changes. `commit_boundary` in `00-overview.md` is **per-phase**, so this is one
   commit per phase, in phase order. Suggested messages:
   - phases 01-03: already committed at Gate 0 of plan 0020 (phase 04 code was committed as
     WIP (227d3a0), unverified)
   - `feat(scaffold): Backend API × Node (Express + JSON repository)`
   - `feat(scaffold): Backend API × Go (Fiber + JSON repository)`
   - `feat(scaffold): backend Beaver Kit adapter (Go/Node write-scopes)`
   - `feat(scaffold): Fullstack composition (web/ + server/ + Docker)`
   - `feat(scaffold): fullstack Beaver Kit adapter`
   - `ci: matrix weekly-scaffold + separate docker-build job`
   - `docs: pin backend/fullstack versions and add feature specs`
2. Commit.
3. Archive the plan: `git mv .beaver/plans/backend-fullstack/ .beaver/plans/.archive/backend-fullstack/`
4. Commit the archive move, e.g. `chore: archive plan backend-fullstack`.
5. Run a memory retro (`beaver-memory-retro` skill) on `.agents/memory/dev/MEMORY.md` and
   `.agents/memory/planner/MEMORY.md`, and confirm
   `node .beaver/scripts/validate-structure.mjs` stays within the memory budget.
