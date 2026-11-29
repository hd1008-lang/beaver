---
phase: 05
title: Backend × Go (Fiber v3) templates
status: pending
depends_on: [02, 03]
---

## Goal

`Backend API` + `GO_FIBER` scaffolds a Fiber v3 module that builds as scaffolded (complete
`go.mod`/`go.sum`), passes its checks in all four auth × testing combinations, and behaves like
the Node backend of Phase 04.

## Decision record

- **2026-11-29, the user: Fiber v3 with Go 1.27**, replacing "stay on v2 / Go 1.24". Why: the
  `go.mod` of Fiber v2.52.16 is marked Deprecated in favour of v3, so new projects would start on
  an abandoned major.
- Pins (checked by the parent session 2026-11-29): `github.com/gofiber/fiber/v3` v3.7.0 (its own
  directive is `go 1.26.0`), `github.com/joho/godotenv` v1.5.1, emitted directive `go 1.26.0`,
  build image `golang:1.27-bookworm` (current Go: 1.27.4 and 1.26.11). The directive must never
  exceed the image's Go version.
- `alpine:3.20` and every R3 constraint stay as they are here; the alpine bump is evaluated in Phase 10.
- Auth uses the standard library only: `crypto/hmac` and `crypto/pbkdf2` (Go 1.24+). The only
  direct modules are fiber and godotenv (no testify, uuid, JWT, bcrypt or `x/crypto` requirement
  of our own; indirect requires come from `go mod tidy`).

## Steps

Owner is `dev` unless a step says otherwise. Steps are in execution order.

### A. Preconditions

- [ ] Toolchain gate: `go version` reports 1.27 or newer and the module proxy is reachable
      (`go list -m github.com/gofiber/fiber/v3@v3.7.0`). The user upgrades Go from 1.18.3; `dev`
      does not install it. Missing or too old: PARK (see Notes).
- [ ] Baseline: copy `test/__snapshots__/backend-filemap.test.ts.snap` and
      `docker-filemap.test.ts.snap` to a temp dir outside the repo, and save the README and
      next-steps output of a Node fixture for each auth value. Needed to prove Node did not change.
- [ ] Correct `00-overview.md` (not done by the planner: the file held uncommitted work):
      R4 now reads that Go is on Fiber v3 by decision of 2026-11-29, so the drift risk is v3 minor
      API changes; the 05 tracker row becomes `n/20` (was `0/8`), updated on every step; the stale
      "next free id 0021" becomes "look up the next free id" (the MySQL entry already exists as
      `backlog/0021`).
- [ ] Install fiber v3.7.0 and godotenv in a scratch module outside the repo and read the
      **installed module source** (`go list -m -f '{{.Dir}}'`), not memory, for: handler
      signature (`c fiber.Ctx`), `Config` (`ErrorHandler`, `BodyLimit`, path unescaping,
      immutability), listen/listener and shutdown API, `c.Params` / `c.Body` / `c.BodyRaw`, the
      request context accessor, `app.Test` and its timeout, and the `cors`, `logger`, `recover`,
      `static` middleware. Record findings that contradict this plan under Notes.

### B. Language-aware shared templates (Node output byte-identical)

- [ ] `src/scaffold/shared/docker.ts`: change only `golang:1.24-bookworm` to
      `golang:1.27-bookworm`. `src/options/backend/constants/index.ts`: description
      `Go + Fiber v3` (the fullstack menu imports this constant, so there is no second copy).
- [ ] `templates/env-example.ts` and `templates/gitignore.ts` take the language (update the
      calls in `node-layout.ts`). Go: `PORT=8080` (compose's `env_file` injects `.env`, so
      `PORT=3000` would break the `8282:8080` mapping); no Node entries in `.gitignore`; keep
      `.env` rules, `*.tmp`, and (JWT only) `data/users.json`; ignore built binaries with anchored
      patterns (`/server`, `/server.exe`, `/bin/`; a bare `server` would ignore `cmd/server/`).
      Go secret instructions, JWT only, no Node needed: `openssl rand -hex 32`, and for Windows
      PowerShell 5.1+ (cryptographic RNG, never `Get-Random`):
      `$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') })`
- [ ] `templates/readme.ts` and the printed next steps in `src/scaffold/backend/index.ts` (move
      the lines to a small exported pure function so a test can read them) are language-aware.
      Go: requires Go 1.26+, `go run ./cmd/server`, build/vet/test commands, the same secret
      instructions, port 8080, `cp .env.example .env` before `docker compose up --build`, the
      single-process / one-replica limitation, the Go description fallback. No npm or node command.

### C. Go templates (`src/scaffold/backend/templates/go/*.ts`, pure string functions)

Generated layout; nothing else unless recorded here:
```
go.mod  go.sum  .env.example  .gitignore
cmd/server/main.go
internal/config/config.go
internal/server/{server.go, middleware.go}
internal/httperr/httperr.go
internal/note/{note.go, repository.go, input.go, handler.go}
internal/store/jsonstore.go
internal/jsonrepo/note.go
JWT:       internal/auth/{token.go, password.go, middleware.go, handler.go}
           internal/user/user.go   internal/jsonrepo/user.go
STANDARD:  internal/{config/config, server/server, note/input, store/jsonstore}_test.go
JWT+STANDARD: internal/auth/auth_test.go, internal/server/auth_test.go
```

- [ ] Module path: one helper used for `go.mod` and all imports. Names allow `[a-zA-Z0-9_-]`;
      lower-case, strip leading `_`/`-`, empty becomes `app`, then prefix `example.com/` so a name
      like `net`, `test` or `cmd` cannot collide with the standard library. Names Go rejects as a
      path element (`vendor`, Windows device names such as `con`) get an `-app` suffix. Keep local
      imports in their own group: gofmt sorts within a group, so mixing them with third-party
      imports would make formatting depend on the project name.
- [ ] `internal/config`: load `.env` with godotenv if present (real env wins). A malformed `.env`
      exits with a fixed message: never print the godotenv error, it can quote file content.
      `PORT` unset = 8080, set but empty / not an integer / outside 1-65535 = error; `DB_PATH`
      default `./data/db.json`; `CORS_ORIGIN` default `http://localhost:5173`, also when empty
      (an empty list may mean "any origin" in Fiber), an origin the middleware would panic on is a
      config error; `STATIC_DIR` made absolute when set. JWT: secret missing, empty or under 32
      characters is rejected without printing it.
- [ ] `internal/store/jsonstore.go`: generic, shape-agnostic, `sync.RWMutex`; a missing file yields
      the initial value; `Update` does read-mutate-write under the write lock and a mutate error
      writes nothing. Write path: `MkdirAll`, `os.CreateTemp` in the **same directory** with a name
      ending `.tmp`, chmod 0644 (CreateTemp gives 0600, unreadable for the host user on the Docker
      volume; Node writes 0644), write, `Sync`, `Close`, `os.Rename` (close first: Windows cannot
      rename an open file), remove the temp file on failure. Renaming over an existing file must
      work on Windows.
- [ ] `internal/note` + `internal/jsonrepo`. **Package-cycle rule (load-bearing):** `note` holds
      model, interface, input validation and handler and never imports `jsonrepo`/`store`;
      `jsonrepo` holds the file schemas and imports `note` (and `user` with JWT). Interface
      `List/Get/Create/Update/Delete(ctx, ...)` with `ErrNotFound`; keep `ctx` (MySQL drop-in).
      IDs: `crypto/rand` hex. JSON fields `id,title,body,createdAt,updatedAt`; timestamps UTC with
      milliseconds like `toISOString`; an empty list is `[]`, not `null`; `id`/`createdAt` immutable.
      **Reused-buffer trap:** strings from `c.Params`, headers or the body are only valid inside
      the handler; `strings.Clone` anything stored or kept longer.
- [ ] Input validation parity (`note/input.go`, reference `node/validation.ts`): decode to
      `map[string]json.RawMessage` and pick only exact keys `title`/`body`. Do not decode straight
      into a struct: `encoding/json` matches keys case-insensitively and treats `null` as absent.
      Non-object body, missing/blank/non-string/null title on POST, non-string/null body = 400;
      PUT with no known field = 400; unknown keys dropped.
- [ ] `internal/httperr` + `internal/server`: routes, status codes, codes and messages equal to
      `node/{routes,middleware,app}.ts`; `NewApp(deps) *fiber.App`.
      - Error handler: `AppError`, then `*fiber.Error` 4xx mapped to a fixed message (400
        `BAD_REQUEST`, 413 `PAYLOAD_TOO_LARGE`, 415 `UNSUPPORTED_MEDIA_TYPE`, other 4xx
        `BAD_REQUEST`), everything else logged and answered 500 `INTERNAL_ERROR`. Panics go through it.
      - Final pathless not-found handler so a known path with a wrong method is 404 as in Node,
        not Fiber's 405.
      - Body middleware before auth and routes, as `express.json` runs in Node: JSON content types
        only, malformed or non-object/array JSON = 400, over 102400 bytes = 413 (exactly 102400
        accepted), the limit also applies **after** decompression, unsupported encoding/charset = 415.
        Rejections by fasthttp before the handlers must use the envelope too.
      - Path id: decode exactly once (check whether Fiber already did), bad percent-encoding = 400.
      - Middleware from `github.com/gofiber/fiber/v3/middleware/*`: recover, cors (origin from
        config; preflight with `Authorization` works), logger.
      - Static, only when `STATIC_DIR` is set: files, then a pathless GET-only SPA fallback that
        skips everything starting with `/api` or `/health`.
- [ ] `cmd/server/main.go`: the only place that constructs stores and repositories. Config error =
      one clear line, exit 1. Bind with `net.Listen` first: failure prints port and reason and
      exits 1; "listening" is logged only after a successful bind; then serve on that listener.
      SIGINT/SIGTERM shut down gracefully with a timeout and exit 0.
- [ ] JWT slice (nothing of it, not even the word, when auth is off). Users in a sibling
      `users.json` of `DB_PATH` (own store). Token: HS256 via `crypto/hmac`, header `alg` must be
      exactly `HS256`, strict unpadded base64url, `hmac.Equal`, `exp` required and enforced, 1 h
      lifetime, non-empty `sub`. Password: `crypto/pbkdf2` SHA-256, 600000 iterations, 16-byte
      `crypto/rand` salt, parameters stored with the hash, `subtle.ConstantTimeCompare`; hash
      outside the store lock. `POST /api/auth/register` 201 / 409, `/login` 200 / 401, both 400
      unless email (trimmed, lower-cased) and password are non-empty strings (exact keys as
      above). Duplicate check **inside** the locked `Update`. All of `/api/notes` requires a token (401).
- [ ] Testing slice: colocated `*_test.go`, only `testing` + `net/http/httptest` + `app.Test`, temp
      dirs via `t.TempDir()`. Cover the nine defect groups of `04-backend-node.md` (Deviations)
      as the Node tests do, plus: case-variant and `null` keys, unknown method 404, body limit
      boundary, compressed oversize body, CORS allowed/denied origin, config table, STATIC_DIR
      (relative path, SPA fallback, `/api` and `/health` not swallowed, no path traversal), store
      overwrite of an existing file, concurrent updates, reused-buffer regression (many creates
      and reads, stored values stay intact); with JWT: five concurrent registrations give one
      201 and four 409, tampered token, `alg` none, expired and missing `exp`.
      Traps: `app.Test` has a short default timeout (PBKDF2 under `-race` exceeds it, set it
      explicitly); `http.NewRequest` refuses a malformed escape, so send that case over a raw
      TCP connection or an opaque URL.
- [ ] `templates/go-layout.ts` with `getGoFileMap(cart)`; wire it into `backend-map.ts` (replace the
      throw). `src/scaffold/backend/index.ts` already composes Docker, `data/db.json` and README.
      Escape backticks (Go struct tags), `${` and backslashes in the TS literals; inspect renders.
- [ ] `go.mod`/`go.sum`: scaffold all four combinations with only the direct requires, run
      `go mod tidy` in each with the real toolchain, then paste the resulting indirect requires
      and the complete `go.sum` into `go/go-mod.ts` and `go/go-sum.ts`. Never hand-write or trim
      them. The four results should be identical; if they are not, make the templates
      cart-driven. If tidy raises the `go` directive or adds a `toolchain` line, stop and report.

### D. Tests in this repo

- [ ] `test/backend-filemap.test.ts`: add a **separate** Go `describe` (keep the Node describe/test
      names so its snapshots stay put): exact path sets and snapshots for four combos, no
      duplicates, no `package.json`/`tsconfig.json`, no `_test.go` when testing is off, no
      `data/db.json`; with auth off no `/jwt/i` in paths, content or README (for `go.sum` check
      only the module column: a base64 hash can contain the letters by chance); PORT 8080 in
      `.env.example`, config, Dockerfile and compose; ignore rules; secret instructions without
      `node`; no npm command in the Go README and next steps; module path cases (`MyAPI`, `_x`,
      `-x`, `__`, `net`, `vendor`, `con`); pins and directive in `go.mod`.
- [ ] `test/docker-filemap.test.ts`: assert `golang:1.27-bookworm`; update the docker snapshot (the
      image line of the two Go renders only). Then run every item of Verify.

## Verify

Fixtures go outside the repo; for each auth in `NOT_USING JWT` × testing in `NOT_USING STANDARD`:
`npx tsx test/helpers/scaffold-backend-fixture.ts "$TMP/be-go-<auth>-<testing>" GO_FIBER <auth> <testing>`.

- [ ] `npm run typecheck` and `npm test` green.
- [ ] Against the step A baseline: every Node snapshot block, Node README and Node next steps are
      byte-identical; the docker snapshot differs in exactly two lines (the Go image).
- [ ] All four fixtures, with `GOTOOLCHAIN=local` and no prior edits: `go mod verify`,
      `go mod tidy -diff` (empty, exit 0), `gofmt -l .` (prints nothing), `go vet ./...`,
      `CGO_ENABLED=0 go build -trimpath ./cmd/server`, `go build ./...`, `go test ./...`.
      With cgo and a C compiler, also `go test -race ./...`; otherwise record that it was not run.
- [ ] Fixtures named `MyAPI`, `_x`, `__`, `net`, `vendor` build and are gofmt-clean.
- [ ] Runtime on all four combos, binary started from the fixture dir with `.env` from
      `.env.example`: `curl localhost:8080/health`; notes CRUD (with a token for JWT) persisted in
      `data/db.json`, second write overwrites the file and leaves no `.tmp`; malformed JSON 400,
      101 KB body 413, `/api/notes/%E0%A4%A` 400, unknown DELETE 404, unknown route 404, wrong
      method 404, all in the envelope and never 500; CORS headers.
- [ ] Runtime, startup: `PORT=abc` and a port already in use exit 1 with a clear line and no
      "listening"; JWT combos with a missing, empty and 31-character secret exit 1 without
      printing it; relative `STATIC_DIR` serves files and the SPA fallback but not for `/api` or
      `/health`; Ctrl+C / SIGTERM exits 0.
- [ ] Parity: send the same request table to a Node and a Go fixture (both auth values) and
      compare status and `error.code`, including malformed JSON **without** a token. Every
      difference is fixed or recorded under Deviations.
- [ ] JWT: the render and the running server keep users only in `data/users.json`, and
      `git check-ignore data/users.json .env` matches in a fixture where `git init` was run.
- [ ] Docker: only if the daemon is already running, `docker build .` in the JWT-STANDARD fixture
      and `curl localhost:8282/health` through compose. Otherwise record "Docker not run" here;
      it is not a reason to park (Phase 09 covers it).
- [ ] `node .beaver/scripts/validate-plans.mjs` exits 0.

## Notes / risks

- **Precondition (human):** commit the Phase 04 work first. This phase edits several of the same
  files and `commit_boundary` is per-phase.
- **PARK RULE.** Toolchain missing/too old or module proxy unreachable after two attempts: set
  `status: blocked`, look up the next free id in `.beaver/backlog/` (**not** 0021, it is taken),
  file `NNNN-go-toolchain-unavailable.md` with
  `source: plans/backend-fullstack/05-backend-go.md` and what was tried (version, command, error),
  link both ways, move on. Steps that need no toolchain may land first. Parking blocks nothing:
  06-08 continue on Node, and 07 defers its two Go combos to the same entry.
- Carries **R4** (pins are strings, only a real build proves them) and part of **R1**: Go emits no
  test-writer; its `dev` scope is Phase 06's job.
- Phase 06 also extends `test/backend-filemap.test.ts`; it builds on the Go describe added here.
- Phase 07's Go combos inherit `PORT=8080` from `server/.env.example`; its root README and next
  steps must reuse the Go secret instructions.
- Intended differences from Node: hex ids instead of UUIDs, PBKDF2 instead of scrypt (users.json is
  not portable between languages), `exp` mandatory, empty `CORS_ORIGIN` never widens to any origin.
- Rollback: restore the `GO_FIBER` throw in `backend-map.ts`; the shared-template changes keep
  Node output unchanged.
