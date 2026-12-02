---
phase: 07
title: Fullstack composition — cart adapters, prefixing, root files
status: done
depends_on: [04, 05]
---

## Goal

`Fullstack` produces a working monorepo: `web/` (prefixed FE map), `server/` (prefixed BE
map), Docker + `data/db.json` + root files at the top level — with the kit suppressed on
both halves via `ai: 'NOT_USING'` (it is re-added once at root in Phase 08).

## Steps

- [x] `src/scaffold/fullstack/templates/carts.ts` — `toReactViteCart(cart)` and
      `toBackendCart(cart)`. Both set `ai: 'NOT_USING'`; project names must be
      **distinct**: `${projectName}-web` and `${projectName}-server`.
      `toReactViteCart` maps `testing: cart.testing === 'STANDARD' ? 'VITEST' : 'NOT_USING'`.
- [x] `src/scaffold/fullstack/templates/root-files.ts` — `getRootFileMap(cart)` emitting
      root `.gitignore`, `.env.example` (`APP_PORT`, `HOST_UID`, `HOST_GID`),
      `data/db.json` (`{"notes": []}`), `README.md`, and — **Node only** — a root
      `package.json` named `<projectName>` with `workspaces: ["web", "server"]`.
      The **Go variant has no root `package.json`**: `web/` is a standalone npm project and
      `server/` is a Go module.
      The root `.gitignore` must ignore `.env`, `data/users.json` (password hashes, JWT auth) and
      `data/*.tmp` (JSON-store temp files) — the Backend map's own `.gitignore` only covers `server/`.
      The root README and the printed next steps must put `cp .env.example .env` before
      `docker compose up --build` (compose fails without the env file).
- [x] `src/scaffold/fullstack/templates/fullstack-map.ts` — `getFullstackFileMap(cart)`:
      ```ts
      const feCart = toReactViteCart(cart);
      const fe = cart.layout === 'FSD' ? getFsdFileMap(feCart) : getBprFileMap(feCart);
      const be = getBackendFileMap(toBackendCart(cart));
      return [
        ...getRootFileMap(cart),
        ...getDockerFileMap({ projectName: cart.projectName, language: cart.language, mode: 'fullstack' }),
        ...prefix('web', fe),
        ...prefix('server', be),
        ...(cart.ai !== 'NOT_USING' ? getFullstackKitFileMap(cart) : []),   // Phase 08
      ];
      ```
      Until Phase 08 lands, the last line is `[]`.
- [x] **Do not edit a single FE template.** FE↔BE wiring is CORS (default origin
      `http://localhost:5173`) plus `VITE_API_URL` — never a Vite dev proxy, which would force
      changes to `src/scaffold/react-vite/templates/vite-config.ts:21-37` and destroy the
      verified zero-FE-edit property.
- [x] `src/scaffold/fullstack/index.ts` — `scaffoldFullstack(cart)`, same shape as
      `src/scaffold/backend/index.ts` (spinner, `dirExists` guard, write, cleanup-on-error,
      next steps). The next-steps output should end at `docker compose up --build`.
- [x] Replace the Phase 03 `not implemented` stub in the fullstack flow with
      `scaffoldFullstack(cart)`.
- [x] `test/fullstack-filemap.test.ts` — 4 combos (`{GO_FIBER, NODE_EXPRESS} × {FSD, BPR}`).
      Every row of the path-collision audit becomes an assertion:
      - no duplicate `relativePath` anywhere in the map
      - `package.json` appears at up to three distinct paths (`web/`, `server/` for Node,
        root for Node) and their three `name` values are **all different** (identical
        workspace names is a hard `npm install` failure)
      - `tsconfig.json` at `web/` and (Node) `server/`; no root `tsconfig.json`
      - `.gitignore` at `web/`, `server/` and root — all three legitimate
      - `.env.example` at `server/` and root only
      - `data/db.json` at root and **not** under `server/`
      - Docker files only at root
      - the Go combo has **no** root `package.json`
      - `web/test/tsconfig.json`'s `extends: '../tsconfig.json'`
        (`src/scaffold/react-vite/templates/testing-setup.ts:37`) still resolves after prefixing
- [x] Extend `test/parse-emitted.test.ts` to `JSON.parse` every `.json` file in both the
      backend and fullstack maps — `data/db.json`, the three `package.json`s and the two
      `tsconfig.json`s are new hand-written JSON surface the current tests never touch.
- [x] `test/helpers/scaffold-fullstack-fixture.ts` — clone
      `test/helpers/scaffold-fixture.ts:16-38`, taking the language from `argv[3]`.

## Verify

- [x] `npm run typecheck` + `npm test` green; `test/fullstack-filemap.test.ts` passes all four
      combos with every assertion above.
- [x] **Node fullstack, real install (the only real check for R2):**
      ```
      npx tsx test/helpers/scaffold-fullstack-fixture.ts "$TMP/fs-node" NODE_EXPRESS
      cd "$TMP/fs-node" && npm install && npm run build
      ```
      both exit 0, and a single `package-lock.json` exists at the root.
- [x] **Go fullstack, real build:**
      ```
      npx tsx test/helpers/scaffold-fullstack-fixture.ts "$TMP/fs-go" GO_FIBER
      cd "$TMP/fs-go/web" && npm install && npm run build
      cd "$TMP/fs-go/server" && go vet ./... && go build ./... && go test ./...
      ```
      all exit 0, and `web/package-lock.json` exists under `web/` (not at root).
- [ ] Manual end-to-end (the thing that actually proves the feature):
      ```
      npm run dev            # Fullstack → Go/Node → JSON file → auth → testing → AI
      cd <project> && docker compose up --build
      curl localhost:8282/health
      curl -X POST localhost:8282/api/notes -H 'content-type: application/json' -d '{"title":"hi"}'
      curl localhost:8282/api/notes         # the created note must be listed
      docker compose down && docker compose up -d   # the note survives → ./data volume works
      ```

## Notes / risks

- Carries **R2**. "I read the code and it looks fine" is explicitly not acceptable
  verification for this phase — the workspace-name, lockfile-location and `.gitignore`
  precedence hazards only surface under a real `npm install && npm run build`.
- Known, accepted cost: the browser tab shows `<projectName>-web` because
  `indexHtmlTemplate(cart.projectName)` is called with the FE cart's name
  (`src/scaffold/react-vite/templates/fsd-layout.ts:29`). The alternative is dropping
  workspaces, which costs a shared lockfile and a more complex Dockerfile. Do not "fix" this.
- Lockfile-location coupling: the Go variant's Dockerfile does `COPY web/package-lock.json*`,
  which is only consistent because Go fullstack has no workspaces. A later "let's add
  workspaces to Go too" change silently breaks the Docker layer cache — leave a comment in
  `root-files.ts` saying so.
- `prefix()` deliberately does not dedupe; collision detection lives in the test above.
- **If Phase 05 is parked:** land the two Node combos, keep the Go combos out of the test
  matrix, and reference the same `backlog/00NN-go-toolchain-unavailable` entry. Do not mark
  this phase `done` while claiming Go was verified.

## Completion notes (2026-12-02)

- Docker was **not run** (not available on this machine), so the `docker compose` end-to-end
  step above stays unticked. Substitute check: in a real fixture per language the server was
  built and started with `STATIC_DIR` pointing at `web/dist`; `/health`, `POST`/`GET /api/notes`
  (with register + bearer token for the JWT fixtures; 401 without a token), `/`, a deep SPA
  path (served `index.html`), an asset `.js` and `/api/nope` (JSON 404) all behaved. The
  `./data` volume survival across `docker compose down/up` is still unverified.
- Fixtures run: Node FSD (JWT + testing) and Node BPR (plain): single root `package-lock.json`,
  `npm install` + `npm run build` exit 0, `npm test` 14 pass. Go FSD (JWT + testing) and Go BPR
  (plain): `web/package-lock.json` only, web build, `go vet`, `go build ./...`, `go test ./...`
  all green.
- Compose reads TWO env files: root `.env` (variable substitution) and `server/.env`
  (`env_file: ./server/.env` in the shared docker map). The README and next steps therefore
  print both `cp` lines before `docker compose up --build`, and `JWT_SECRET` goes in `server/.env`.
- Project names are normalised for the FE half only (`npmBaseName`: lowercase, leading `._-`
  stripped), because `web/` becomes an npm workspace in the Node variant; simple lowercase
  names still produce exactly `<name>-web` / `<name>-server`.
- Phase 08 adds the kit at the marked spot at the end of `getFullstackFileMap`; the test
  "emits no Beaver Kit yet" must be flipped then.
