---
plan: 0018
title: Backend API + Fullstack project types (Go/Fiber, Node/Express, JSON store, Docker)
status: pending
created: 2026-08-09
commit_boundary: per-phase
---

## Goal

Add two new project types to beaver — `Backend API` (standalone) and `Fullstack`
(`web/` + `server/` + Docker at root) — built on **one** `getBackendFileMap()` used by
both entry points. Target outcome: `npx beaver` → choose `Fullstack` → a monorepo that
runs immediately with `docker compose up --build`.

Source of truth for WHAT/HOW: the approved design doc (Vietnamese) reviewed with the user.
This plan is its executable decomposition — do **not** redesign scope here.

## Decisions already locked (do not re-litigate)

1. **Both entry points, phased** — `getBackendFileMap()` is written once and consumed by
   the standalone `Backend API` type and by `Fullstack`.
2. **Docker: single-image model** — multi-stage build, BE serves the FE static `dist`,
   compose with one service + a `./data` volume (mirrors the user's `hd1008-lang/translate` repo).
3. **Database: real JSON file store; MySQL is a disabled teaser** — BE is written behind a
   Repository interface so MySQL drops in later.
4. **BE content**: sample CRUD + `/health`, standard middleware, testing setup. **Auth (JWT)
   is its own menu option**, not implied by anything else.
5. **FE↔BE wiring is CORS + `VITE_API_URL`, never a Vite dev proxy** — a proxy would force
   edits to `src/scaffold/react-vite/templates/vite-config.ts` and destroy the verified
   "zero FE template edits" property.
6. **No merged harness adapter** — three separate adapters (backend Go, backend Node,
   fullstack). Merging would require refactoring the 456-line
   `src/scaffold/react-vite/templates/harness-setup.ts` to expose prose as composable
   fragments — exactly the speculative abstraction `AGENTS.md` forbids.

## Verified findings this plan rests on

- **Path prefixing is content-safe.** Every react-vite template resolves from its own
  project root — `src/scaffold/react-vite/templates/vite-config.ts:25-31` uses
  `path.resolve(__dirname, './src/...')`, `src/scaffold/react-vite/templates/tsconfig.ts:20`
  uses `baseUrl: '.'`. `FileMap` is `Array<{relativePath, content}>`
  (`src/scaffold/utils.ts:4`), so moving the whole FE map under `web/` is a `map()` —
  **zero FE template edits**.
- **The harness is suppressible via `ai: 'NOT_USING'`.**
  `src/scaffold/react-vite/templates/fsd-layout.ts:31` already spreads the harness
  conditionally. Fullstack builds an FE cart clone with `ai: 'NOT_USING'` (harness
  suppressed) and re-adds the harness **exactly once** at root.
- **`writeProjectFile` has no `mode` argument** (`src/scaffold/utils.ts:15-23` — always
  0644, `content` is a string). Therefore `scripts/docker-entrypoint.sh` **must** get
  `chmod +x` inside the Dockerfile. No core change required.
- **`dev.writeScope` is React-shaped** (`src/scaffold/shared/harness-setup.ts:40`). In a Go
  project the `dev` agent cannot write `internal/`, `cmd/`, `go.mod` — the guard blocks
  every edit. This is risk R1 and is fixed in Phase 01.
- **The pinned-versions table lives at `test/helpers/beaver-sections.md:84+`**, not in
  `AGENTS.md`. `AGENTS.md` is regen-managed; hand-editing it fails
  `test/golden-dogfood.test.ts`.

## Scope

**New directories / files**

```
src/options/backend/{constants/index.ts, index.ts}
src/options/fullstack/{constants/index.ts, index.ts}
src/scaffold/shared/docker.ts
src/scaffold/backend/index.ts                       ← clone of react-vite/index.ts:11-67
src/scaffold/backend/templates/backend-map.ts       ← getBackendFileMap (shared entry)
src/scaffold/backend/templates/{go-layout,node-layout,env-example,gitignore,harness-setup}.ts
src/scaffold/backend/templates/go/*.ts              go-mod, main, config, server, middleware,
                                                    httperr, note-{model,repo,handler}, jsonstore,
                                                    jsonrepo, auth, tests
src/scaffold/backend/templates/node/*.ts            package-json, tsconfig, index, app, config,
                                                    middleware, errors, routes, repositories,
                                                    json-store, auth, vitest-config, tests
src/scaffold/fullstack/index.ts
src/scaffold/fullstack/templates/{fullstack-map,carts,root-files,harness-setup}.ts
src/scaffold/harness-only/templates/{backend-skeleton,fullstack-skeleton}.ts
test/helpers/scaffold-{backend,fullstack}-fixture.ts
test/{backend,fullstack,docker}-filemap.test.ts
```

**Existing files touched**

| File | Change | Phase |
|---|---|---|
| `src/scaffold/shared/harness-setup.ts` (`:126`, `:180-192`, `:398`) | `devWriteScope` / `testWriteScope` params | 01 |
| `src/scaffold/utils.ts:4` | `prefix()` helper | 02 |
| `src/constants/index.ts:19` | insert `BackendApi` + `Fullstack` **between** `ChromeExtension` and `Nuxt` (keeps the Nuxt teaser last; `src/options/index.ts:9` filter picks them up automatically) | 03 |
| `src/types/index.ts:38-43,57,85+` | `EnabledValue<T>`, `Cart` union, `BackendCore`, `FullstackCore` | 03 |
| `src/options/index.ts:35` | two new `else if` branches with dynamic `import()` | 03 |
| `package.json` scripts | `"typecheck": "tsc --noEmit"` | 03 |
| `src/options/harness-only/constants/index.ts:34` | add `Backend` + `Fullstack` to `HARNESS_MENU_PROJECT_TYPE` | 06 / 08 |
| `src/scaffold/harness-only/index.ts:13-17` | two new `case`s → skeleton templates | 06 / 08 |
| `test/parse-emitted.test.ts` | `JSON.parse` every `.json` in the backend + fullstack maps | 07 |
| `.github/workflows/weekly-scaffold.yml` | matrix + separate `docker-build` job | 09 |
| `test/helpers/beaver-sections.md:84+` | pinned-versions rows, then regen | 10 |

The `AGENTS.md` "Adding New Project Types" checklist needs **no change** — both new types
follow steps 1–5 verbatim.

## Non-goals

- **MySQL implementation.** The menu row is a `disabled: true` teaser. The Repository
  interface exists so MySQL is a later drop-in (a `src/repositories/mysql/` directory plus
  one changed line in `src/index.ts`).
- **Refactoring `aiToHarness`.** It is already duplicated verbatim at
  `src/scaffold/react-vite/templates/harness-setup.ts:427-431` and
  `src/scaffold/harness-only/templates/generic-skeleton.ts:96-100`. A 4th/5th copy is
  consistent with the codebase; do **not** hoist it in this feature.
- **Hoisting `selectFromMenu`.** Three verbatim copies already exist (react-vite `:17-35`,
  chrome-extension `:14-32`, harness-only `:10-25`). The 4th is consistency, not debt.
- **Multi-replica / concurrent-writer JSON store.** Single-process, one replica. This
  limitation must be stated explicitly in the generated `README.md` and `AGENTS.md` — it is
  the answer to "why is there a MySQL menu row?".
- **Vite dev proxy, `testify`, `google/uuid`, standalone cors/logger/recover Go modules.**
  All deliberately excluded (see design doc).

## Risks

**R1 — the harness write-scope is React-shaped, and nothing surfaces it until an agent is
blocked at runtime.** `src/scaffold/shared/harness-setup.ts:40` is verified. In a generated
Go backend the `dev` agent cannot write `internal/`, `cmd/`, `go.mod`. Worse, the fix has a
second-order trap: `validate-structure.mjs` derives an agent's "primary owned dir" from
`writeScope[0]` and requires uniqueness (documented at `harness-setup.ts:137-147`, root
cause recorded in `backlog/0018`), so a Go `test-writer` scoped `['internal/', …]` would
collide with the Go `dev` scope `['internal/', …]`. **That is why Go emits no test-writer at
all.** Phase 01 and the Go adapter must be verified by *actually running*
`.beaver/scripts/validate-structure.mjs` inside a Go fixture — not by reading the render.

**R2 — prefixing is safe for template *content* but not for *tooling semantics*.** The
verified fact covers only `vite.config.ts` and `tsconfig.json`. It does **not** cover:
npm workspace-name uniqueness (a hard `npm install` failure), lockfile location (workspaces
put one at root, while the Go variant's `COPY web/package-lock.json*` expects it under
`web/` — currently consistent because Go fullstack has no workspaces, but a later "add
workspaces to Go too" change would silently break the Docker layer cache), and `.gitignore`
precedence. The only real check is `npm install && npm run build` at the fullstack root in
CI. **"I read the code and it looks fine" is not acceptable verification here.**

**R3 — the Docker branch is invisible to `npm test`.** Three things only fail at
`docker build` / `docker run`: (a) `chmod +x` on the 0644 entrypoint — "simplifying" that
line away kills every image at startup; (b) `chown -R "${HOST_UID:-1000}"` requires the
container to still be root at `ENTRYPOINT` — adding a `USER` directive to "harden" it breaks
this silently; (c) a distroless/scratch base has no shell, so the entrypoint cannot run —
that is why the Go image uses `alpine:3.20`. All three are exactly the kind of "obvious
improvement" a later contributor will want to revert.

**R4 — major-version drift.** Fiber v2→v3 and Express 4→5 are source-incompatible.
Templates are plain strings, so a wrong pin generates a project that does not compile, and
only the weekly CI catches it. Mitigations are already baked into the design: the static
fallback is written with `app.use()` **without a path** (works on Express 4 *and* 5 —
Express 5's path-to-regexp v8 rejects a bare `'*'`), Go takes cors/logger/recover from
inside the fiber module (no independent pins), and testify/uuid are dropped entirely.

## Phase dependency shape (for parking)

```
01 ──┬── 02 ──┬── 04 ──┬── 06 ──┐
     └── 03 ──┘   05 ──┘        ├── 08
                  04+05 ── 07 ──┘
                  07 ──┬── 09   (tail, parkable)
                       └── 10   (tail, parkable)
```

- **04 and 05 are siblings.** Language dispatch is a `switch`, so parking 05 (no Go
  toolchain) never blocks the Node branch through 06–08.
- **07 depends on 04 + 05.** If 05 is parked, land the Node fullstack half and defer the two
  Go combos to the same backlog entry — do not block the whole phase.
- **09 and 10 are the tail** and are independently parkable; parking either blocks nothing.

## First-touch dev tasks (planner cannot write `backlog/`)

The planner agent's guard hard-blocks writes to `.beaver/backlog/`. Before this plan is
archived, `dev` must file this entry (next free id at time of writing: **0021**):

> `backlog/00NN-mysql-repository-adapter.md` — `status: open`, `severity: low`,
> `source: plans/backend-fullstack/00-overview.md`.
> **Symptom:** `BACKEND_MENU_DATABASE.mysql` ships as `disabled: true` ("Upcoming..."), so
> `EnabledValue<typeof BACKEND_MENU_DATABASE>` narrows to `'JSON_FILE'` only.
> **Suggested direction:** flip `disabled: false`, which widens the union and makes
> TypeScript report every unhandled site. Implement `src/repositories/mysql/` (Node) and
> `internal/mysqlrepo/` (Go) against the existing Repository interface; the JSON store's
> single-process limitation documented in the generated README is the motivation.

Park-triggered backlog entries (Phases 05 and 09) are described inside those phase files.

## Ordered phases

| # | Phase | Status | Steps | Updated |
|---|---|---|---|---|
| 01 | harness-write-scope-params | done | 7/7 | 2026-08-09 |
| 02 | prefix-and-docker | done | 8/8 | 2026-08-09 |
| 03 | types-flows-dispatch | done | 10/10 | 2026-08-09 |
| 04 | backend-node | pending | 0/11 | 2026-08-09 |
| 05 | backend-go | pending | 0/8 | 2026-08-09 |
| 06 | backend-harness-adapter | pending | 0/8 | 2026-08-09 |
| 07 | fullstack-composition | pending | 0/9 | 2026-08-09 |
| 08 | fullstack-harness-adapter | pending | 0/7 | 2026-08-09 |
| 09 | ci-matrix | pending | 0/7 | 2026-08-09 |
| 10 | docs-and-versions | pending | 0/8 | 2026-08-09 |
