---
phase: 05
title: Backend × Go (Fiber) templates
status: pending
depends_on: [02, 03]
---

## Goal

`Backend API` + `GO_FIBER` scaffolds a Go module that passes `go vet`, `go build` and
`go test` — the sibling of Phase 04 behind the same `getBackendFileMap` switch.

## Steps

- [ ] `src/scaffold/backend/templates/go/*.ts` — pure string-returning templates:
      `go-mod, main, config, server, middleware, httperr, note-model, note-repo,
      note-handler, jsonstore, jsonrepo, auth, tests`. Generated layout:
      ```
      cmd/server/main.go            config, store, repos, NewApp, ShutdownWithTimeout
      internal/config/config.go
      internal/server/{server.go, middleware.go}   NewApp(deps) *fiber.App; cors/logger/recover
      internal/httperr/httperr.go                  AppError + fiber.ErrorHandler
      internal/note/{note.go, repository.go, handler.go}   model + INTERFACE + handler
      internal/store/jsonstore.go                  atomic, shape-agnostic, sync.RWMutex
      internal/jsonrepo/{schema.go, note.go}       db.json schema + implements note.Repository
      ```
- [ ] **Package-cycle discipline (load-bearing):** `internal/note` holds only the model and
      the interface; `internal/jsonrepo` holds the `db.json` schema and imports `note` (and
      `user` when auth is on). Putting the schema inside `store` instead creates a cycle the
      moment auth adds users.
- [ ] Repository contract mirrors the Node half: `internal/note/repository.go` declares
      `var ErrNotFound = errors.New(...)` and an interface `List/Get/Create/Update/Delete(ctx, ...)`.
      Keep `ctx` — dropping it forces a signature change across the board when MySQL arrives.
- [ ] `internal/store/jsonstore.go` — shape-agnostic, `sync.RWMutex`, write path
      `os.CreateTemp` → write → `Sync()` → `Close()` → `os.Rename`. IDs from `crypto/rand`
      rendered as hex — do **not** add `google/uuid`.
- [ ] Take cors/logger/recover from inside the fiber module — do **not** pin them as separate
      dependencies. Do **not** add `testify`: tests use `go test` + `net/http/httptest` only.
- [ ] Conditional slices: `auth === 'JWT'` adds the auth package, middleware, routes and a
      user repository (`internal/user` + `internal/jsonrepo` schema entry);
      `testing === 'STANDARD'` adds `*_test.go` files **colocated** with their packages
      (Go idiom — never under a `test/` directory).
- [ ] Wire the `GO_FIBER` case into `getBackendFileMap`'s switch and into
      `scaffoldBackend`'s docker/root-file composition (`mode: 'backend'`, `data/db.json`,
      `README.md` with the single-process limitation stated).
- [ ] Extend `test/helpers/scaffold-backend-fixture.ts` usage docs for `GO_FIBER`
      (the helper already reads the language from `argv[3]`).

## Verify

- [ ] `npm run typecheck` + `npm test` green.
- [ ] Fixture end-to-end:
      ```
      npx tsx test/helpers/scaffold-backend-fixture.ts "$TMP/be-go" GO_FIBER
      cd "$TMP/be-go" && go vet ./... && go build ./... && go test ./...
      ```
      all three exit 0.
- [ ] Run the built binary and `curl localhost:8080/health`, then POST/GET `/api/notes` and
      confirm the note persists into `data/db.json`.
- [ ] Render with `auth: 'NOT_USING'` and grep the whole map: no content mentions `jwt`/`JWT`.
- [ ] Render with `GO_FIBER` and assert the map contains **no** `package.json` path and no
      `tsconfig.json` path.

## Notes / risks

- **Real park risk (PARK RULE).** If the machine or CI has no Go toolchain, or if the
  toolchain version cannot satisfy the `go` directive, do **not** retry a third time. Set
  this phase `status: blocked`, have `dev` file `backlog/00NN-go-toolchain-unavailable.md`
  (next free id at time of writing: **0021**) with
  `source: plans/backend-fullstack/05-backend-go.md`, record exactly what was already tried
  (toolchain version, the failing command, the error), link both ways, and move on.
  **Parking this phase blocks nothing**: language dispatch is a `switch`, so Phases 06–08 can
  proceed on the Node branch. Phase 07 then lands the Node fullstack combos and defers the
  two Go combos to the same backlog entry.
- Carries **R4** for the Go half — two pins need explicit verification before this phase is
  done:
  - `github.com/gofiber/fiber/v2` at `v2.52.x`. **Stay on v2.** Fiber v3's API differs
    fundamentally (`c fiber.Ctx` vs `c *fiber.Ctx`, different middleware import paths).
  - The `go` directive in `go.mod` (design says `1.24`) must not be newer than the toolchain
    inside `golang:1.24-bookworm`, or the Docker build fails.
  - `github.com/joho/godotenv` at `v1.5.1`.
- Carries part of **R1**: Go's `dev` write scope (`internal/`, `cmd/`, `go.mod`) and the
  decision to emit **no** test-writer for Go are handled in Phase 06 — do not attempt a Go
  test-writer here.
- Rollback: the Go templates are additive; removing the `GO_FIBER` switch case disables the
  branch without touching Node.
