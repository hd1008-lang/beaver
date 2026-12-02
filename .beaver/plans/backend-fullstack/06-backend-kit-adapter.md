---
phase: 06
title: Backend kit adapter (Go and Node write-scopes)
status: done
depends_on: [01, 04]
---

## Goal

`ai !== 'NOT_USING'` on a `Backend API` project emits a correct kit whose `dev` agent can
actually write the stack's real directories — verified by running the emitted validator
inside a real fixture, not by reading the render.

> **Progress 2026-11-29: Node half done, Go half pending (waits on Phase 05).** Steps that
> include Go stay unticked below; the Node part of each is annotated "Node done".
> Corrections applied to the Node half (they win over the table below):
> - `devWriteScope` also lists `package-lock.json`, `vitest.config.ts`, `.env.example`,
>   `.gitignore`, `.dockerignore`, `README.md`; it never lists `scripts/` (`kb()` rewrites it to
>   `.beaver/scripts/`, which would let dev edit the guard), `.env`, or `data/` (data only through
>   the Repository). `scripts/docker-entrypoint.sh` is therefore main-session only (said in the
>   dev agent text). The guard matches every entry by **prefix** (`rel.startsWith`), so
>   `package.json` also covers `package.json.bak`, `README.md` covers `README.mdx`,
>   `Dockerfile` covers `Dockerfile.prod`.
> - `testWriteScope` is `['test/']` only; `testing: 'NOT_USING'` emits neither test-writer nor
>   the test-author skill.
> - Slug is `lowercase`, `_` to `-`, leading/trailing `-` stripped, empty becomes `app`
>   (`backendSlug`, also used by the `--ai` skeleton).
> - No Go branch yet (Simplicity First): the Go params (layer enum, Go write scope, no
>   test-writer per R1) land with/after Phase 05.
> - Tests live in `test/backend-kit.test.ts` (new, own snapshot), not in
>   `test/backend-filemap.test.ts`; Go renders are not covered yet.
> - `beaver --ai` Backend skeleton is language-neutral (the flow asks no language): union dev
>   scope (`src/ internal/ cmd/ ... go.mod go.sum ...`), `auth` flow/layer always present, no
>   test-writer (no testing question), no stack named in its text.
> - Found, not fixed: kit assets say `node scripts/...` while scaffolds emit `.beaver/scripts/`
>   (see `backlog/0027`).

> **Progress 2026-12-02: Go half done (Phase 05 is done).** `kit-go.ts` next to `kit-setup.ts`
> (`getBackendKitFileMap` dispatches on `cart.language`), `GO_FIBER` wired in `backend-map.ts`,
> Go tests in `test/backend-kit.test.ts` (4 renders, exact path lists, one fixed-clock snapshot,
> scopes, guard, emitted validators, pins read back from `go-mod.ts`). Evidence: tsc, build,
> 483 vitest tests, `regen-dogfood --check` 0/0/0, and 7 Go fixtures (all 4 combos plus `MyAPI`,
> `_x`, `__`) outside the repo: validators exit 0, `go mod tidy -diff`, `gofmt -l`, `go vet`,
> `go build`, `go test` all clean; a Node JWT/STANDARD fixture also passes the validators.
> Go decisions (win over the table below; `layerEnum` is `cmd, config, server, httperr, note,
> store, jsonrepo, [auth, user], _cross`, `seedDocs` layer is `note`): `devWriteScope` is `internal/ cmd/ go.mod go.sum
> .env.example .gitignore .dockerignore Dockerfile docker-compose.yml README.md .github/
> backlog/ plans/` (no `data/`, `scripts/`, `.env`); `layerEnum` follows the real
> `internal/` packages (incl. `httperr`); with `testing: 'STANDARD'` there is still no
> test-writer (R1), so `dev` writes `*_test.go` beside the code.

## Steps

- [x] Read `.beaver/docs/features/beaver-kit/beaver-kit.spec.en.md` before editing — the
      adapter contract (`KitParams`, flow/layer enums, seed docs) is specified there.
- [x] `src/scaffold/backend/templates/kit-setup.ts` — new file exporting
      `getBackendKitFileMap(cart: BackendCore): FileMap`, which calls
      `buildKitFileMap` with the Phase 01 `devWriteScope` / `testWriteScope` params.
      **Node done**, Go params pending Phase 05.
- [x] Parameterise per language (**Node done**, Go column pending):
      | Param | Go | Node |
      |---|---|---|
      | `flowEnum` | `api, data, [auth], infra, architecture, onboarding, _meta` | same |
      | `layerEnum` | `cmd, config, server, note, store, jsonrepo, [auth, user], _cross` | `routes, middleware, repositories, config, types, _cross` |
      | `devWriteScope` | `['internal/','cmd/','go.mod','data/','Dockerfile','docker-compose.yml','.github/','backlog/','plans/']` | `['src/','test/','package.json','tsconfig.json','vitest.config.ts','Dockerfile','docker-compose.yml','.github/','backlog/','plans/']` |
      | `testing` | **`undefined` even when `cart.testing === 'STANDARD'`** (see R1) | `{ testWriterAgent, testAuthorSkill }` |
      | `seedDocs` | `docs/features/notes/notes.spec.en.md` | same |
- [x] `conventionsSkill` content (both languages): never touch `data/db.json` directly — all
      access goes through the Repository interface; the error envelope shape; configuration
      only via env. State the JSON store's single-process limitation here too.
      **Node done** (Go text pending Phase 05).
- [x] Wire `getBackendKitFileMap` into `getBackendFileMap` behind
      `cart.ai !== 'NOT_USING'`, mirroring the conditional spread at
      `src/scaffold/react-vite/templates/fsd-layout.ts:31`. **Node case done** (the wiring lives
      in `src/scaffold/backend/templates/backend-map.ts`); the `GO_FIBER` case still throws.
- [x] `src/options/kit-only/constants/index.ts` — add a `Backend` row to
      `KIT_MENU_PROJECT_TYPE` (the `beaver --ai` path).
- [x] `src/scaffold/kit-only/index.ts` — add the `Backend` case to `getFileMap`, pointing at a new
      `src/scaffold/kit-only/templates/backend-skeleton.ts`, modelled on
      `generic-skeleton.ts` (118 lines). The skeleton `AGENTS.md` **must** include the Agent
      Routing table and the PARK RULE section (they come from the shared asset — stubs are
      minimal only for conventions/stack detail).
- [x] (**Node done** in `test/backend-kit.test.ts`: four AI-on renders, exact kit path lists,
      one fixed-clock full-content snapshot, scopes, guard behaviour, emitted validators run for
      real; Go renders pending) `test/backend-filemap.test.ts` — path-list snapshots for all 8 renders
      (`{GO_FIBER, NODE_EXPRESS} × {auth on/off} × {testing on/off}`), plus **one**
      full-content snapshot for a single combo (same discipline as the
      `testing: full content` test in `test/filemap-snapshots.test.ts`). Invariants: no duplicate `relativePath`;
      Go renders contain no `package.json`-shaped path; Node renders contain no `.go` path;
      `auth: 'NOT_USING'` renders mention `jwt`/`JWT` nowhere in any content.

## Verify

- [x] `npm run typecheck` + `npm test` green; `test/backend-filemap.test.ts` passes with all
      8 path-list snapshots plus the full-content combo. (Node: typecheck, build and
      `vitest run` 233 tests green on 2026-11-29; Go renders pending.)
- [x] **Run the emitted validator for real** (this is the only acceptable proof for R1):
      scaffold a Go fixture with `ai` on and `testing: 'STANDARD'`, then from inside it run
      `node .beaver/scripts/validate-structure.mjs` — exit code 0, no
      "share the same primary owned directory" error. Repeat for a Node fixture with the same
      settings. (**Node done 2026-11-29**: JWT/STANDARD and NOT_USING/NOT_USING fixtures with
      `ai: CLAUDE` pass validate-structure, validate-plans, lint-docs-frontmatter,
      build-docs-index, build-memory-index, `npm install`, `npm run build`, and `npm run test:run`
      where testing is on. Go fixture pending Phase 05.)
- [x] Inside the Go fixture, confirm the emitted
      `scripts/agent-guard-core.mjs` `WRITE_SCOPES` actually lists `internal/`, `cmd/`,
      `go.mod` for `dev` (wired in Phase 01).
- [x] Confirm the Go fixture emits **no** `test-writer` agent file and no test-writer entry in
      `WRITE_SCOPES`, even with `testing: 'STANDARD'`.
- [x] `npx tsx test/helpers/regen-dogfood.ts --check` reports 0 differing / 0 missing /
      0 orphaned — this phase must not perturb beaver's own kit.

Run the validator check for **both** languages before marking this phase done. A green Node
fixture with a red Go fixture is not "done" — it is the exact failure mode R1 predicts.

## Notes / risks

- Carries **R1**. Go emits no test-writer *by design*: `validate-structure.mjs` derives an
  agent's primary owned dir from `writeScope[0]` and requires uniqueness (see the
  comment on `TEST_WRITER_DEF` in `src/scaffold/shared/kit-setup.ts` and `backlog/0018`). A Go test-writer scoped
  `['internal/', …]` would collide with the Go `dev` scope. Node keeps its test-writer because
  `TEST_WRITER_DEF.writeScope[0]` is `'test/'`, which is uniquely owned.
- If Phase 05 is parked, this phase is still completable on the Node branch — do the Node
  half, and record in the phase notes that the Go fixture verification is deferred to the same
  backlog entry. Do not mark this phase `done` while claiming Go was verified.
- Rollback: the adapter is a new file and one conditional spread; removing the spread returns
  the backend to `ai: 'NOT_USING'` behaviour.
