---
phase: 06
title: Backend harness adapter (Go and Node write-scopes)
status: pending
depends_on: [01, 04]
---

## Goal

`ai !== 'NOT_USING'` on a `Backend API` project emits a correct harness whose `dev` agent can
actually write the stack's real directories — verified by running the emitted validator
inside a real fixture, not by reading the render.

## Steps

- [ ] Read `.beaver/docs/features/ai-harness/ai-harness.spec.en.md` before editing — the
      adapter contract (`HarnessParams`, flow/layer enums, seed docs) is specified there.
- [ ] `src/scaffold/backend/templates/harness-setup.ts` — new file exporting
      `getBackendHarnessFileMap(cart: BackendCore): FileMap`, which calls
      `buildHarnessFileMap` with the Phase 01 `devWriteScope` / `testWriteScope` params.
      Duplicate `aiToHarness` verbatim (5th copy — see `00-overview.md` non-goals; do not
      hoist it).
- [ ] Parameterise per language:
      | Param | Go | Node |
      |---|---|---|
      | `flowEnum` | `api, data, [auth], infra, architecture, onboarding, _meta` | same |
      | `layerEnum` | `cmd, config, server, note, store, jsonrepo, [auth, user], _cross` | `routes, middleware, repositories, config, types, _cross` |
      | `devWriteScope` | `['internal/','cmd/','go.mod','data/','Dockerfile','docker-compose.yml','.github/','backlog/','plans/']` | `['src/','test/','package.json','tsconfig.json','vitest.config.ts','Dockerfile','docker-compose.yml','.github/','backlog/','plans/']` |
      | `testing` | **`undefined` even when `cart.testing === 'STANDARD'`** (see R1) | `{ testWriterAgent, testAuthorSkill }` |
      | `seedDocs` | `docs/features/notes/notes.spec.en.md` | same |
- [ ] `conventionsSkill` content (both languages): never touch `data/db.json` directly — all
      access goes through the Repository interface; the error envelope shape; configuration
      only via env. State the JSON store's single-process limitation here too.
- [ ] Wire `getBackendHarnessFileMap` into `getBackendFileMap` behind
      `cart.ai !== 'NOT_USING'`, mirroring the conditional spread at
      `src/scaffold/react-vite/templates/fsd-layout.ts:31`.
- [ ] `src/options/harness-only/constants/index.ts:34` — add a `Backend` row to
      `HARNESS_MENU_PROJECT_TYPE` (the `beaver --ai` path).
- [ ] `src/scaffold/harness-only/index.ts:13-17` — add the `Backend` case pointing at a new
      `src/scaffold/harness-only/templates/backend-skeleton.ts`, modelled on
      `generic-skeleton.ts` (118 lines). The skeleton `AGENTS.md` **must** include the Agent
      Routing table and the PARK RULE section (they come from the shared asset — stubs are
      minimal only for conventions/stack detail).
- [ ] `test/backend-filemap.test.ts` — path-list snapshots for all 8 renders
      (`{GO_FIBER, NODE_EXPRESS} × {auth on/off} × {testing on/off}`), plus **one**
      full-content snapshot for a single combo (same discipline as
      `test/filemap-snapshots.test.ts:36-40`). Invariants: no duplicate `relativePath`;
      Go renders contain no `package.json`-shaped path; Node renders contain no `.go` path;
      `auth: 'NOT_USING'` renders mention `jwt`/`JWT` nowhere in any content.

## Verify

- [ ] `npm run typecheck` + `npm test` green; `test/backend-filemap.test.ts` passes with all
      8 path-list snapshots plus the full-content combo.
- [ ] **Run the emitted validator for real** (this is the only acceptable proof for R1):
      scaffold a Go fixture with `ai` on and `testing: 'STANDARD'`, then from inside it run
      `node .beaver/scripts/validate-structure.mjs` — exit code 0, no
      "share the same primary owned directory" error. Repeat for a Node fixture with the same
      settings.
- [ ] Inside the Go fixture, confirm `.claude/settings.json` / the emitted
      `scripts/agent-guard-core.mjs` `WRITE_SCOPES` actually list `internal/`, `cmd/`,
      `go.mod` for `dev`, and confirm `.codex/agents/dev.toml`'s `scopeList` shows the same
      set (both consumers wired in Phase 01).
- [ ] Confirm the Go fixture emits **no** `test-writer` agent file and no test-writer entry in
      `WRITE_SCOPES`, even with `testing: 'STANDARD'`.
- [ ] `npx tsx test/helpers/regen-dogfood.ts --check` reports 0 differing / 0 missing /
      0 orphaned — this phase must not perturb beaver's own harness.

Run the validator check for **both** languages before marking this phase done. A green Node
fixture with a red Go fixture is not "done" — it is the exact failure mode R1 predicts.

## Notes / risks

- Carries **R1**. Go emits no test-writer *by design*: `validate-structure.mjs` derives an
  agent's primary owned dir from `writeScope[0]` and requires uniqueness (see
  `src/scaffold/shared/harness-setup.ts:137-147` and `backlog/0018`). A Go test-writer scoped
  `['internal/', …]` would collide with the Go `dev` scope. Node keeps its test-writer because
  `TEST_WRITER_DEF.writeScope[0]` is `'test/'`, which is uniquely owned.
- If Phase 05 is parked, this phase is still completable on the Node branch — do the Node
  half, and record in the phase notes that the Go fixture verification is deferred to the same
  backlog entry. Do not mark this phase `done` while claiming Go was verified.
- Rollback: the adapter is a new file and one conditional spread; removing the spread returns
  the backend to `ai: 'NOT_USING'` behaviour.
