---
phase: 02
title: Shared plumbing — prefix() helper + Docker file map
status: done
depends_on: [01]
---

## Goal

Two reusable pieces exist and are covered by tests: a `prefix()` FileMap helper, and
`getDockerFileMap()` producing the single-image Docker setup for all four
`language × mode` combinations.

## Steps

- [x] Add `prefix()` to `src/scaffold/utils.ts`, immediately after the `FileMap` type
      (`:4`):
      ```ts
      export const prefix = (dir: string, files: FileMap): FileMap =>
        files.map((f) => ({ ...f, relativePath: `${dir}/${f.relativePath}` }));
      ```
      It deliberately does **not** dedupe or validate — duplicate-path detection belongs to
      the tests, matching the existing invariant style at
      `test/filemap-snapshots.test.ts:44-48`.
- [x] Create `src/scaffold/shared/docker.ts` exporting
      `getDockerFileMap({ projectName, language, mode }): FileMap`, where
      `language` is `'GO_FIBER' | 'NODE_EXPRESS'` and `mode` is `'backend' | 'fullstack'`.
- [x] Emit `Dockerfile`. Multi-stage, per the design doc:
      - Go: `node:22-bookworm-slim AS web` (fullstack only) → `golang:1.24-bookworm AS build`
        (`CGO_ENABLED=0 go build -trimpath -o /out/server ./cmd/server`) →
        `alpine:3.20 AS runtime` with `RUN apk add --no-cache ca-certificates`.
      - Node: mirrors the `translate` repo — `node:22-bookworm-slim`,
        `npm ci --omit=dev -w server`, copying `server/dist` (+ `web/dist` in fullstack mode).
      - `mode: 'backend'` drops the `web` stage and the `STATIC_DIR` env entirely.
      - Runtime stage sets `ENV PORT=8080 DB_PATH=/app/data/db.json` (+ `STATIC_DIR=/app/web/dist`
        in fullstack mode), `COPY data /app/seed-data`, then
        `RUN sed -i 's/\r$//' scripts/docker-entrypoint.sh && chmod +x scripts/docker-entrypoint.sh`,
        `EXPOSE 8080`, `ENTRYPOINT ["scripts/docker-entrypoint.sh"]`, `CMD [<binary>]`.
- [x] Emit `scripts/docker-entrypoint.sh` verbatim in the shape below (resource names adapted):
      ```sh
      #!/bin/sh
      set -e
      mkdir -p /app/data
      if [ -d /app/seed-data ] && [ ! -f /app/data/db.json ]; then cp -a /app/seed-data/. /app/data/; fi
      chown -R "${HOST_UID:-1000}:${HOST_GID:-1000}" /app/data
      exec "$@"
      ```
- [x] Emit `docker-compose.yml` — one service, `build: .`, port mapping from `APP_PORT`,
      volume `./data:/app/data`, and `HOST_UID`/`HOST_GID` passed through as environment.
- [x] Emit `.dockerignore` (at minimum `node_modules`, `**/node_modules`, `dist`,
      `**/dist`, `.git`, `data`) and `.gitattributes` containing `*.sh text eol=lf`.
- [x] Write `test/docker-filemap.test.ts` — snapshot all four renders
      (`{GO_FIBER, NODE_EXPRESS} × {backend, fullstack}`).
- [x] Add the invariant assertions to that test: every render's `Dockerfile` contains
      `chmod +x` **and** `ENTRYPOINT`; no render contains a `USER` directive; the Go render's
      runtime stage is `alpine:3.20` (not distroless/scratch); `backend`-mode renders contain
      no `STATIC_DIR` and no `AS web` stage.

## Verify

- [x] `npm test` green — `test/docker-filemap.test.ts` passes with 4 fresh snapshots.
- [x] `npx tsc --noEmit` clean.
- [x] Still zero churn in `test/__snapshots__/filemap-snapshots.test.ts.snap` and in the
      dogfooded harness files (`git status --porcelain AGENTS.md .claude/ .codex/` empty) —
      `prefix()` is additive and nothing consumes it yet.

## Notes / risks

- Carries **R3**. The three assertions in the last step are the only automated defence for
  the Docker branch — `npm test` can never execute `docker build`. Do not "simplify" the
  `chmod +x` line, do not add a `USER` directive, do not swap alpine for distroless: the
  entrypoint needs a shell plus `cp`/`chown`, and `chown` needs the container to still be
  root at `ENTRYPOINT`.
- `writeProjectFile` (`src/scaffold/utils.ts:15-23`) always writes 0644 and has no `mode`
  argument — that is precisely why `chmod +x` must live inside the Dockerfile. Do not add a
  `mode` parameter to core for this.
- Rollback: both files are new/additive; revert `src/scaffold/utils.ts` and delete
  `src/scaffold/shared/docker.ts` + the test.

## Resolution (2026-08-09)

`prefix()` added to `src/scaffold/utils.ts` immediately after the `FileMap` type, exactly as
specced (no dedupe/validation).

`src/scaffold/shared/docker.ts` created, exporting `getDockerFileMap({ projectName, language,
mode }): FileMap`. Implementation dispatches on `language` via `goDockerfileTemplate(mode)` /
`nodeDockerfileTemplate(mode)`, each using the vite-config.ts conditional-fragment idiom
(precomputed chunks carrying their own leading newline, spliced with no separator) to toggle
the `web` build stage / `STATIC_DIR` env / `COPY --from=web` line on `mode`. All 5 files emitted
per render: `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `scripts/docker-entrypoint.sh`,
`.gitattributes`. `docker-compose.yml`'s `env_file` points at `./server/.env` in fullstack mode
and `./.env` in backend mode; container port is 8080 (Go) / 3000 (Node) via a
`Record<DockerLanguage, number>` lookup.

**R3 load-bearing details preserved verbatim**: the `RUN sed -i 's/\r$//' ... && chmod +x ...`
line (Go runtime stage needed `\\r` — not `\r` — in the TS template-literal source so the
emitted Dockerfile text is literally backslash-r, not an actual CR byte; confirmed correct in
the rendered snapshot), no `USER` directive anywhere, Go runtime base is `alpine:3.20` (never
distroless/scratch). Same `\$` escaping trap applied to `docker-compose.yml`'s `${APP_PORT:-8282}`/`${HOST_UID:-1000}`
and the entrypoint script's `${HOST_UID:-1000}:${HOST_GID:-1000}` — written as `\${...}` in the
template-literal source so they survive as literal shell/compose variable references in the
emitted files, not JS template interpolation.

`test/docker-filemap.test.ts` written: 4 fresh full-content snapshots (sorted by
`relativePath`), plus per-render invariant assertions (`chmod +x`, `ENTRYPOINT`, no `^USER `
line, no duplicate `relativePath`) and conditional assertions for the Go-only
(`alpine:3.20`, not `scratch`/`distroless` as an actual `FROM` base) and backend-mode-only
(`no STATIC_DIR`, `no AS web`) invariants.

**One bug found and fixed during verification**: the first draft of the "not distroless/scratch"
assertion used a bare `/distroless|scratch/` regex, which matched the Dockerfile's own explanatory
comment (`# alpine, not distroless/scratch — ...`) and false-failed both Go renders. Fixed to
anchor on an actual `FROM` directive: `/^FROM\s+(scratch|.*distroless)/im`.

**Verification**: `npm test` — 120/120 tests green (116 pre-existing + 4 new docker-filemap
snapshot tests, all invariant assertions passing). `npx tsc --noEmit` clean. `npm run build`
succeeds. `git status --porcelain test/__snapshots__/filemap-snapshots.test.ts.snap AGENTS.md
CLAUDE.md .claude/ .codex/` printed nothing — zero churn in the golden/dogfood set, confirming
`prefix()` and `docker.ts` are additive and unconsumed by any existing caller.
`node .beaver/scripts/validate-plans.mjs` passes.
