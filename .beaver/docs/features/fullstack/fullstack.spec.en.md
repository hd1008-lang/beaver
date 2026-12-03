---
title: Fullstack Project Type — Feature Spec
feature: fullstack
flow: scaffold
layer: _cross
status: active
lang: en
related: [features/backend/backend.spec.en.md, features/beaver-kit/beaver-kit.spec.en.md, features/kit-only/kit-only.spec.en.md, features/react-vite/react-vite.spec.en.md]
keywords: [fullstack, prefix, web, server, cors, vite_api_url, cors_origin, ai_not_using, getfullstackfilemap, getrootfilemap, carts, npmbasename, collision, workspaces, dockercompose, static_dir, gotchas]
updated: 2026-12-03
---

# Fullstack Project Type — Feature Spec

## Context

`Fullstack` (menu value `FULLSTACK`) scaffolds one repository with two halves:

- `web/` — the React + Vite frontend from the react-vite project type, unchanged.
- `server/` — the backend API from the backend project type, unchanged
  (`features/backend/backend.spec.en.md`).

Plus root-level files shared by both halves: Docker, compose, `data/db.json`, root `README.md`,
and (Node only) a root `package.json` with npm workspaces. One Beaver Kit is emitted at the root.

The design doc behind it is the plan `plans/backend-fullstack` (archived after phase 10). Docker
runs one image, and the server also serves the built frontend.

## Root Cause / Key Finding

Both halves are complete project file maps that already know nothing about their location. Every
react-vite template resolves its paths from its own root (`vite.config.ts` uses
`path.resolve(__dirname, './src/...')`, `tsconfig.json` uses `baseUrl: '.'`). A `FileMap` is an
array of `{relativePath, content}`, so moving the whole frontend under `web/` is a `map()`, with
zero frontend template edits.

## Solution / Pattern

### Composition model

`getFullstackFileMap(cart)` in `src/scaffold/fullstack/templates/fullstack-map.ts`:

```ts
[
  ...getRootFileMap(cart),                       // root-owned files
  ...getDockerFileMap({ mode: 'fullstack', ... }),// root Docker files
  ...prefix('web', fe),                          // getFsdFileMap or getBprFileMap, by cart.layout
  ...prefix('server', be),                       // getBackendFileMap(toBackendCart(cart))
  ...(cart.ai !== 'NOT_USING' ? getFullstackKitFileMap(cart) : []),
]
```

- `prefix(dir, files)` (`src/scaffold/utils.ts`) only rewrites `relativePath`. It does not dedupe or
  validate. Collisions are caught by tests (see the audit table below).
- `toReactViteCart(cart)` (`carts.ts`) builds the FE cart. `projectName` is `<npmBaseName>-web`,
  `testing` is `VITEST` when the shared testing choice is `STANDARD` (else `NOT_USING`), and
  `ai` is `NOT_USING`. Other fields are copied from the Fullstack cart.
- `toBackendCart(cart)` (`carts.ts`) builds the BE cart. `projectName` is `<npmBaseName>-server`,
  and `ai` is `NOT_USING`.
- `npmBaseName(projectName)` lowercases the name and strips leading `.`, `_` and `-` (fallback
  `app`). It is the one normalisation for npm package names in both halves and the root.

### Ai suppression and the single kit

The FE and BE halves are built with `ai: 'NOT_USING'`, so neither emits its own kit. The root
emits exactly one kit through `getFullstackKitFileMap` (`src/scaffold/fullstack/templates/kit-setup.ts`),
which is written fresh rather than merged with the react-vite or backend adapters. It reuses only
`backendSlug`. Its flow enum is `ui, api, data, [auth], infra, architecture, onboarding, _meta`, and
its layer enum is `web, server, _cross`. Its dev `writeScope` is `web/`, `server/`, `data/`,
`Dockerfile`, `docker-compose.yml`, `package.json`, `.github/`, `backlog/`, `plans/` (see the
backend spec for the scope rules). The seed doc is `docs/features/notes/notes.spec.en.md` (`_cross`).

Kit paths are rendered with `baseDir = '.beaver'`. `AGENTS.md`, `CLAUDE.md`, `.claude/` and
`.agents/` stay at root.

### Root-owned files (`src/scaffold/fullstack/templates/root-files.ts`, `getRootFileMap`)

| File | Content |
|---|---|
| `.gitignore` | node_modules, dist, env files (`!.env.example`), `data/users.json`, `data/*.tmp`, logs, `.agents/audit.log` |
| `.env.example` | `APP_PORT=8282`, `HOST_UID=1000`, `HOST_GID=1000` (read by compose, not by the server) |
| `data/db.json` | `{ "notes": [] }`, the seed copied into the volume on first run |
| `README.md` | layout, local development, tests, Docker, database limitation |
| `package.json` | Node only: `name` = `npmBaseName`, `private`, `workspaces: ['web', 'server']`, scripts `dev:web`, `dev:server`, `build`, and `test` with testing |

Go fullstack has no root `package.json`. `web/` is a standalone npm project with its own
`web/package-lock.json`.

Root Docker files come from `getDockerFileMap` (`src/scaffold/shared/docker.ts`, mode `fullstack`):
`Dockerfile`, `docker-compose.yml`, `.dockerignore`, `scripts/docker-entrypoint.sh`, `.gitattributes`.
In fullstack mode, compose loads `env_file: ./server/.env` (not `./.env`). The Node Dockerfile runs
`npm run build -w web` and `npm run build -w server`. The Go Dockerfile builds `server/` and runs
`npm run build` in a `web` stage that uses `node:22-bookworm-slim`. The runtime sets
`STATIC_DIR=/app/web/dist`, and the server serves `web/dist` on the same origin.

### Path-collision audit

`prefix()` deliberately does not dedupe, so this table is the reviewed namespace map. Each row
states how the fullstack test suite (`test/fullstack-filemap.test.ts`) checks it.

| Namespace | Paths | Source | Checked by |
|---|---|---|---|
| Root app files | `.gitignore`, `.env.example`, `data/db.json`, `README.md` | `getRootFileMap` | no duplicate `relativePath` (asserted across the language x layout x auth x testing matrix in the test) |
| Root Node workspace | `package.json` (Node only) | `getRootFileMap` | package names are unique: root `<base>`, `web` `<base>-web`, `server` `<base>-server` |
| Root Docker | `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `scripts/docker-entrypoint.sh`, `.gitattributes` | `getDockerFileMap` | no duplicate `relativePath` |
| FE half | `web/**` (all react-vite files, e.g. `web/package.json`, `web/vite.config.ts`, `web/.gitignore`) | `prefix('web', ...)` | no duplicate `relativePath` |
| BE half | `server/**` (`server/package.json` or `server/go.mod`, `server/.env.example`, `server/.gitignore`, ...) | `prefix('server', ...)` | no duplicate `relativePath` |
| Kit | `AGENTS.md`, `CLAUDE.md`, `.claude/**`, `.agents/memory/*/MEMORY.md`, `.beaver/**` | `getFullstackKitFileMap` | no kit paths under `web/` or `server/`; one root `AGENTS.md` |

Overlap is impossible by construction between `web/`, `server/`, and root-owned paths. The only
pairs that look alike (`.gitignore`, `.env.example`, `package.json`) differ by prefix or by their
npm name.

### Lockfile location (risk R2)

Node: workspaces put one `package-lock.json` at the root. The Docker layer copies root
`package.json`, `server/package.json`, and `web/package.json`. Go: no workspaces, so
`web/package-lock.json` lives under `web/`, and the Dockerfile copies
`COPY web/package.json web/package-lock.json*`. Adding workspaces to Go, or removing them from
Node, silently breaks the Docker layer cache and the install step. Only `npm install` and
`npm run build` at the fullstack root in CI catch this, so reading the render is not enough.

### CORS and `VITE_API_URL` wiring

The two halves run on different origins in development. The rule is: the browser reads the API
origin from one variable, and the server allows the frontend origin through another. There is no
Vite dev proxy, so `web/vite.config.ts` stays as generated.

- Server: `CORS_ORIGIN` (default `http://localhost:5173`), read in `server/src/config.ts` (Node) or
  `server/internal/config/config.go` (Go, validated as an origin). `server/.env.example` carries it.
- Browser: the kit says browser code reads `import.meta.env.VITE_API_URL` (documented in
  `web/.env.local`, e.g. `VITE_API_URL=http://localhost:8080` for Go or `3000` for Node). The root
  README repeats this.
- In Docker the server serves `web/dist` itself, so the origins match and CORS is not exercised.

**Known gap:** the generated React starter does not read `VITE_API_URL`. The home page makes no
API call (the kit says new calls belong in `web/src/shared/api/` or `web/src/lib/`). See gotcha (b).

### Run and build commands (generated)

- Node: `npm install` at the root, then `npm run dev:server` (port 3000) and `npm run dev:web`
  (port 5173). `npm test` runs `test:run` in both workspaces when testing is on.
- Go: `cp server/.env.example server/.env`, `cd server && go run ./cmd/server` (port 8080), and
  `cd web && npm install && npm run dev`.
- Docker: `cp .env.example .env` and `cp server/.env.example server/.env`, then
  `docker compose up --build`. The app is at `http://localhost:8282`.

## Key Decisions

- **Prefix, do not refactor.** The FE and BE maps were not changed to be fullstack-aware. Fullstack
  is a composition layer, so the FE and BE tests still cover each half.
- **One kit, at the root.** Claude Code discovers kit files at the repo root only. A kit under
  `web/` or `server/` would be ignored, and it would collide with the root one.
- **Shared testing question.** One `testing` choice drives the FE `VITEST` and the BE test set,
  because asking twice invites mismatched setups.
- **Distinct npm names.** npm rejects duplicate workspace names with a hard install failure, so
  `npmBaseName` is applied to the root, `-web` and `-server`.
- **Language-neutral kit-only skeleton.** `fullstack-skeleton.ts` serves existing repos, see
  `features/kit-only/kit-only.spec.en.md`.

## Known gotchas

These are the three gotchas recorded at the time of the phase 10 review (2026-12-03). They are
open. None is fixed by this spec.

**(a) Local runs write `server/data/db.json`; Docker writes the root `./data`.**
`DB_PATH` defaults to `./data/db.json` in both `server/.env.example` and the code defaults. The path
is relative to the process working directory. `npm run dev:server` runs inside the `server/`
workspace, and `cd server && go run ./cmd/server` also runs there, so the local file is
`server/data/db.json`. The root `data/db.json` is only the seed for Docker and is not used locally.
Under Docker, `DB_PATH=/app/data/db.json` and the root `./data` is mounted into `/app/data`. Two
databases can therefore exist. Developers who edit the root `data/db.json` see no effect locally.

**(b) `VITE_API_URL` is documented but not read by the generated frontend.**
The root README, the kit (`fullstack/templates/kit-setup.ts`) and `kit-only/fullstack-skeleton.ts`
all tell the user to use `import.meta.env.VITE_API_URL`. The react-vite templates do not reference it
(search finds it only in the fullstack and kit-only sources), and the starter page makes no API call.
Any new frontend call must add the read itself.

**(c) The kit `dev` scope includes `data/`, but the kit forbids hand-editing `data/*.json`.**
`DEV_WRITE_SCOPE` in `fullstack/templates/kit-setup.ts` lists `data/`, so the guard allows writes
there. The kit prose says never edit `data/*.json` by hand, and the guard does not enforce that
prose. Agents may still write the file, so the rule is advisory.

## Related Files
- `src/options/fullstack/index.ts` — `flowFullstack`: layout, router, state, query, css, linter (react-vite menus), language, database, auth, testing, AI, description
- `src/scaffold/fullstack/index.ts` — `scaffoldFullstack`
- `src/scaffold/fullstack/templates/fullstack-map.ts` — `getFullstackFileMap` (composition)
- `src/scaffold/fullstack/templates/carts.ts` — `toReactViteCart`, `toBackendCart`, `npmBaseName`
- `src/scaffold/fullstack/templates/root-files.ts` — `getRootFileMap`, `serverPort`, root README and `package.json`
- `src/scaffold/fullstack/templates/kit-setup.ts` — `getFullstackKitFileMap`, `DEV_WRITE_SCOPE`
- `src/scaffold/fullstack/templates/next-steps.ts` — next-step output
- `src/scaffold/utils.ts` — `prefix`, `FileMap`, `writeProjectFile`
- `src/scaffold/shared/docker.ts` — `getDockerFileMap` (mode `fullstack`)
- `src/scaffold/react-vite/templates/fsd-layout.ts`, `bpr-layout.ts` — FE map
- `src/scaffold/backend/templates/backend-map.ts` — BE map
- `src/types/index.ts` — `FullstackCore`
- `src/scaffold/kit-only/templates/fullstack-skeleton.ts` — kit-only variant for existing repos
- `test/fullstack-filemap.test.ts` — duplicate-path and package-name assertions
- `test/backend-kit.test.ts`, `test/docker-filemap.test.ts`
