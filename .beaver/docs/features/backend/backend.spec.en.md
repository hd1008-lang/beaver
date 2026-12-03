---
title: Backend API Project Type — Feature Spec
feature: backend
flow: scaffold
layer: _cross
status: active
lang: en
related: [features/fullstack/fullstack.spec.en.md, features/beaver-kit/beaver-kit.spec.en.md, features/kit-only/kit-only.spec.en.md]
keywords: [backend, backendapi, express, fiber, nodeexpress, gofiber, jsonstore, jsonfile, noterepository, repository, jwt, docker, dockerfile, entrypoint, cors, writescope, devwritescope, kit, memory]
updated: 2026-12-03
---

# Backend API Project Type — Feature Spec

## Context

`Backend API` (menu value `BACKEND_API`) scaffolds a standalone JSON-backed REST API in one of two
languages: Go + Fiber v3 or Node + Express 5 + TypeScript. The same file map is reused by the
`Fullstack` project type (see `features/fullstack/fullstack.spec.en.md`), which places it under
`server/`. This spec covers the standalone type and the parts of the backend map that Fullstack
inherits unchanged.

The plan that introduced it is `plans/backend-fullstack` (archived after phase 10). Product
decisions recorded there: a Repository interface so MySQL can be added later, sample notes CRUD plus
`/health`, JWT as its own menu option, and one Docker image per project.

## Root Cause / Key Finding

Two entry points (standalone and Fullstack) must not drift. The implementation therefore has one
pure function per language, `getNodeFileMap(cart)` and `getGoFileMap(cart)`, and one dispatcher,
`getBackendFileMap(cart)` in `src/scaffold/backend/templates/backend-map.ts`. Every file is a pure
string function of the cart. Nothing in the map knows whether it sits at the project root or under
`server/`.

## Solution / Pattern

### Menu flow

Entry: `flowBackend(cart)` in `src/options/backend/index.ts`, dispatched from `src/options/index.ts`
when the top-level choice is `BACKEND_API`. Questions, in order:

1. `Project name:` — `[a-zA-Z0-9_-]+`, required.
2. `Choose a Language` — `BACKEND_MENU_LANGUAGE` (`GO_FIBER` | `NODE_EXPRESS`).
3. `Choose a Database` — `BACKEND_MENU_DATABASE`. `JSON_FILE` is enabled; `MYSQL` is a greyed-out
   `Upcoming...` row (`disabled: true`, not filtered out, so it still renders).
4. `Choose an Auth setup` — `BACKEND_MENU_AUTH` (`NOT_USING` | `JWT`).
5. `Choose a Testing setup` — `BACKEND_MENU_TESTING` (`NOT_USING` | `STANDARD`).
6. `Choose an AI setup` — `BACKEND_MENU_AI` (`NOT_USING` | `CLAUDE`).
7. `Describe your project (one line):` — asked only when `cart.ai !== 'NOT_USING'`. Required.

Menu selections use the shared `selectFromMenu` helper (a copy, by design; see the plan).

### Cart fields

`BackendCore` in `src/types/index.ts`:

| Field | Type | Values |
|---|---|---|
| `type` | `BACKEND_API` | fixed |
| `projectName` | string | `[a-zA-Z0-9_-]+` |
| `language` | `BACKEND_MENU_LANGUAGE_VALUE` | `GO_FIBER`, `NODE_EXPRESS` |
| `database` | `BACKEND_MENU_DATABASE_VALUE` | `JSON_FILE` (MySQL is `disabled`, so not in the union) |
| `auth` | `BACKEND_MENU_AUTH_VALUE` | `NOT_USING`, `JWT` |
| `testing` | `BACKEND_MENU_TESTING_VALUE` | `NOT_USING`, `STANDARD` |
| `ai` | `BACKEND_MENU_AI_VALUE` | `NOT_USING`, `CLAUDE` |
| `productDescription` | string | required when `ai` is not `NOT_USING` |

`EnabledValue<T>` narrows each union to the rows whose `disabled` is `false`, so flipping MySQL to
enabled widens the type and TypeScript lists every unhandled site.

### Scaffold orchestrator

`scaffoldBackend(cart)` in `src/scaffold/backend/index.ts` writes, in order:

- `getBackendFileMap(cart)` (the language layout, plus the kit when `ai` is set),
- `getDockerFileMap({ mode: 'backend', language, projectName })` from `src/scaffold/shared/docker.ts`,
- root `data/db.json` (`{ "notes": [] }`) and root `README.md` (`backendReadmeTemplate`).

It refuses an existing directory, shows a spinner, and on error removes the partial directory and
exits with code 1. The same spinner, guard and cleanup shape is used by `scaffoldFullstack`.

### Node + Express layout (`src/scaffold/backend/templates/node-layout.ts`)

Always emitted: `package.json`, `tsconfig.json`, `.env.example`, `.gitignore`, `src/index.ts`,
`src/app.ts`, `src/config.ts`, `src/errors.ts`, `src/types.ts`, `src/validation.ts`,
`src/middleware/{request-logger,error-handler,not-found}.ts`, `src/routes/{health,notes}.ts`,
`src/repositories/note-repository.ts`, `src/repositories/json/{json-store,json-note-repository}.ts`.

- `JWT`: adds `src/auth/jwt.ts`, `src/middleware/require-auth.ts`, `src/routes/auth.ts`,
  `src/repositories/user-repository.ts`, `src/repositories/json/json-user-repository.ts`.
  Mounts `/api/auth`, and the notes routes require a bearer token.
- `STANDARD` testing: adds `vitest.config.ts`, `test/README.md`, `test/tsconfig.json`,
  `test/api/health.test.ts`, `test/api/notes.test.ts`, `test/specs/api/notes.spec.md`, and
  `test/api/auth.test.ts` with JWT. Needs Node >= 22.12 (from the menu text).

Pinned libraries: express 5.2.1, cors 2.8.6, dotenv 17.4.2, tsx 4.23.11; with testing, vitest 5.1.2
and supertest 7.2.2. Full table: `AGENTS.md` "Pinned Library Versions" (regenerated from
`test/helpers/beaver-sections.md`).

### Go + Fiber layout (`src/scaffold/backend/templates/go-layout.ts`)

Always emitted: `go.mod`, `go.sum`, `.env.example`, `.gitignore`, `cmd/server/main.go`,
`internal/config/config.go`, `internal/server/{server,middleware}.go`, `internal/httperr/httperr.go`,
`internal/note/{note,repository,input,handler}.go`, `internal/store/jsonstore.go`,
`internal/jsonrepo/note.go`.

- `JWT`: adds `internal/auth/{token,password,middleware,handler}.go`, `internal/user/user.go`,
  `internal/jsonrepo/user.go`.
- `STANDARD` testing: colocated `*_test.go` (`internal/config`, `internal/server`, `internal/note`,
  `internal/store`; plus `internal/auth` and `internal/server/auth_test.go` with JWT). No separate
  test directory and no test-writer agent (see Key Decisions).

Pins: Go directive 1.26.0, `github.com/gofiber/fiber/v3` v3.7.0, `github.com/joho/godotenv` v1.5.1.
The Fiber CORS, logger and recover middleware come from inside the fiber module.

### Repository contract

The HTTP layer depends only on the interface, so a MySQL implementation is a drop-in.

- Node, `src/repositories/note-repository.ts`:
  `NoteRepository` with `list(): Promise<Note[]>`, `get(id): Promise<Note | null>`,
  `create(input): Promise<Note>`, `update(id, Partial<NoteInput>): Promise<Note | null>`,
  `remove(id): Promise<boolean>`. Async, and not-found is `null` or `false`, never a throw.
- Go, `internal/note/repository.go` (interface in `note-model.ts`):
  `Repository` with `List(ctx)`, `Get(ctx, id)`, `Create(ctx, CreateInput)`,
  `Update(ctx, id, UpdateInput)`, `Delete(ctx, id) error`. Context-aware.
- JWT adds `UserRepository` (Node: `src/repositories/user-repository.ts`; Go: `internal/user` with
  `internal/jsonrepo/user.go`).

The JSON implementations are `src/repositories/json/json-note-repository.ts` (Node) and
`internal/jsonrepo` (`note.go`, `user.go`, Go).

### JSON store and its limits

- Node `JsonStore<T>` (`src/repositories/json/json-store.ts`): an in-process promise chain
  serializes read-modify-write, and the write is atomic (write `<file>.<pid>.tmp`, then `rename`).
  A missing file reads as the initial value. Reads merge over the initial value so new fields
  appear in old files.
- Go store (`internal/store/jsonstore.go`): `sync.RWMutex` plus temp file and `os.Rename`.

**Limits (state these in every generated README and AGENTS.md):**
- Single process only. The mutex protects against interleaved writes inside one process, not
  against a second process or replica writing the same file.
- Run exactly one replica. Multi-replica or concurrent-writer deployments are out of scope until a
  real database adapter exists (backlog `0021-mysql-repository-adapter`).
- With JWT in Go, the users file is a separate store, `users.json` next to `DB_PATH`. The Go config
  refuses a `DB_PATH` named `users.json`.

### Configuration (environment)

Read only in `src/config.ts` (Node) and `internal/config/config.go` (Go). Variables are listed in
`.env.example`.

| Variable | Default | Notes |
|---|---|---|
| `PORT` | 3000 (Node), 8080 (Go) | integer 1-65535 |
| `DB_PATH` | `./data/db.json` | relative to the process working directory |
| `CORS_ORIGIN` | `http://localhost:5173` | validated as an origin |
| `STATIC_DIR` | unset | set only by the Docker fullstack image; standalone serves no static files |
| `JWT_SECRET` | empty in `.env.example` | required with JWT; at least 32 characters; the server refuses to boot without it and never echoes it |

### Routes

- `GET /health`
- `/api/notes` (CRUD on `Note`; bearer token when JWT)
- `/api/auth` (JWT only)

### Docker model (`src/scaffold/shared/docker.ts`, `getDockerFileMap`)

One image, multi-stage, shared by the standalone and Fullstack types (`mode` is `backend` or
`fullstack`).

| Language | Build stage | Runtime stage |
|---|---|---|
| Node | `node:22-bookworm-slim` | `node:22-bookworm-slim` (`npm install --omit=dev`) |
| Go | `golang:1.27-bookworm` (`CGO_ENABLED=0 go build -trimpath`) | `alpine:3.24` |

Go uses alpine, not distroless or scratch, because the entrypoint needs a shell plus `cp` and
`chown`. The runtime adds `ca-certificates` through `apk`.

Generated root files: `Dockerfile`, `docker-compose.yml`, `.dockerignore`,
`scripts/docker-entrypoint.sh`, `.gitattributes` (`*.sh text eol=lf`).

Compose: one service `app`, port `${APP_PORT:-8282}` to the container port (8080 Go, 3000 Node),
volume `./data:/app/data`, `HOST_UID`/`HOST_GID` (default 1000), `env_file: ./.env`.

Three details are load-bearing and invisible to `npm test` (only `docker build` and `docker run`
catch a regression):

1. `chmod +x scripts/docker-entrypoint.sh` in the Dockerfile. `writeProjectFile` has no mode
   argument, so the file lands as 0644.
2. No `USER` directive. The entrypoint runs `chown -R` as root.
3. The Go runtime is `alpine:3.24`, not distroless or scratch.

The entrypoint creates `/app/data`, copies `/app/seed-data` into it on the first run (only when
`db.json` is absent), chowns it to `HOST_UID:HOST_GID`, then `exec "$@"`.

`.dockerignore` keeps `.env` files, `data/users.json` and `*.tmp` out of the image. It deliberately
does not ignore `data/`, because the `COPY data /app/seed-data` line needs it.

### Beaver Kit (kit write-scopes)

When `ai` is `CLAUDE`, the kit is appended to the backend file map. Node uses
`getBackendKitFileMap` (`src/scaffold/backend/templates/kit-setup.ts`), and Go dispatches to
`goKitParts` (`src/scaffold/backend/templates/kit-go.ts`). Both call `buildKitFileMap` from
`src/scaffold/shared/kit-setup.ts`.

The `dev` agent's `writeScope` is language-specific:

- Node `NODE_DEV_WRITE_SCOPE`: `src/`, `test/`, `package.json`, `package-lock.json`,
  `tsconfig.json`, `vitest.config.ts`, `.env.example`, `.gitignore`, `.dockerignore`, `Dockerfile`,
  `docker-compose.yml`, `README.md`, `.github/`, `backlog/`, `plans/`. With testing, the test-writer
  agent scope is `test/`.
- Go `GO_DEV_WRITE_SCOPE`: `internal/`, `cmd/`, `go.mod`, `go.sum`, `.env.example`, `.gitignore`,
  `.dockerignore`, `Dockerfile`, `docker-compose.yml`, `README.md`, `.github/`, `backlog/`, `plans/`.
  No test-writer is emitted for Go.

Neither list contains `scripts/` (the kit would rewrite it to the guard's own directory), `.env`,
or `data/`. Scope entries match by prefix. `.beaver/` paths are rendered through `baseDir`.

### Key Decisions

- **One file map, two entry points.** Duplicating the Go and Node layouts for Fullstack would drift.
  Fullstack prefixes this map instead.
- **Go has no test-writer.** A `test-writer` scoped to `internal/` would collide with `dev` on its
  primary owned directory, which `validate-structure.mjs` forbids. Go tests live beside the code.
- **MySQL is a disabled teaser, not a feature.** The row exists so the Repository contract and the
  union types are ready; `EnabledValue` makes enabling it a one-line change plus compile errors.
- **No ORM and no auth library.** JWT and password hashing are hand-rolled on `node:crypto` and the
  Go standard library, which keeps the pin list short.

## Known gotchas

- Go and Node both read `DB_PATH` relative to the working directory. Running the server outside
  Docker writes `server/data/db.json` in Fullstack, not the root `data/`. See the Fullstack spec.
- A `Backend API` project has its own `data/db.json` at the project root. Under Docker, that root
  directory is mounted to `/app/data`.
- The kit `dev` scope for Node does not include `data/`. Generated kit prose forbids hand-editing
  `data/*.json`, and the guard does not enforce that prose.

## Related Files
- `src/options/backend/constants/index.ts` — menu rows (`BACKEND_MENU_*`)
- `src/options/backend/index.ts` — `flowBackend`, menu functions
- `src/types/index.ts` — `BackendCore`, `EnabledValue`, `BACKEND_MENU_*_VALUE`
- `src/scaffold/backend/index.ts` — `scaffoldBackend`
- `src/scaffold/backend/templates/backend-map.ts` — `getBackendFileMap` (language dispatch)
- `src/scaffold/backend/templates/node-layout.ts` — `getNodeFileMap`
- `src/scaffold/backend/templates/go-layout.ts` — `getGoFileMap`
- `src/scaffold/backend/templates/node/repositories.ts`, `node/json-store.ts` — Node repository contract and store
- `src/scaffold/backend/templates/go/note-model.ts`, `go/jsonstore.ts`, `go/config.ts` — Go repository, store, config
- `src/scaffold/backend/templates/kit-setup.ts`, `kit-go.ts` — backend kit adapters
- `src/scaffold/shared/docker.ts` — `getDockerFileMap`, image tags, entrypoint
- `src/scaffold/backend/templates/readme.ts` — generated README (JSON-store limitation)
- `test/backend-filemap.test.ts`, `test/backend-kit.test.ts`, `test/docker-filemap.test.ts`
