---
phase: 04
title: Backend × Node templates, getBackendFileMap, scaffoldBackend
status: done
depends_on: [02, 03]
---

## Goal

`Backend API` + `NODE_EXPRESS` scaffolds a project that installs, builds, tests and serves
`/health` — rendered with `ai: 'NOT_USING'` for now (the kit adapter lands in Phase 06).

## Steps

- [x] `src/scaffold/backend/templates/backend-map.ts` — `getBackendFileMap(cart: BackendCore): FileMap`,
      the single entry point shared by this project type and by Fullstack (Phase 07). It
      dispatches on `cart.language` with a `switch`, so the Go branch (Phase 05) can be
      parked without blocking anything here.
- [x] `src/scaffold/backend/templates/node/*.ts` — pure string-returning template functions:
      `package-json, tsconfig, index, app, config, middleware, errors, routes, repositories,
      json-store, auth, vitest-config, tests`. Generated layout:
      ```
      src/index.ts        loadConfig → createApp → listen → graceful shutdown
      src/app.ts          createApp(deps): Express   (exported so supertest can mount it)
      src/config.ts       dotenv + typed env, fail fast on a missing required var
      src/errors.ts       HttpError(status, code, message)
      src/middleware/{request-logger,error-handler,not-found}.ts
      src/routes/{health,notes}.ts
      src/repositories/note-repository.ts            ← INTERFACE
      src/repositories/json/{json-store.ts, json-note-repository.ts}
      ```
- [x] Repository contract (this is what makes MySQL a drop-in — do not "simplify" it to
      sync methods): `list/get/create/update/remove` all return `Promise`, `get`/`update`
      return `| null` to signal not-found out of band (`remove` returns `boolean`).
      `src/repositories/json/json-store.ts` implements `JsonStore<T>` with
      (a) `private queue: Promise<unknown>` as a 3-line in-process mutex serialising
      read-modify-write, always reassigned with `.catch(() => {})` so one error cannot wedge
      the chain, and (b) `writeAtomic` = write `${filePath}.${pid}.tmp` then `rename`.
      IDs come from `crypto.randomUUID()` — do not add a uuid dependency.
- [x] Wiring: `createApp({ notes: NoteRepository })` in `src/app.ts`; `src/index.ts` is the
      **only** place that constructs
      `new JsonNoteRepository(new JsonStore(config.dbPath, { notes: [] }))`.
- [x] Conditional slices, all cart-driven (no option's artefacts may appear when it is off):
      - `auth === 'JWT'` → `src/auth/jwt.ts`, `src/middleware/require-auth.ts`,
        `src/routes/auth.ts`, `src/repositories/user-repository.ts` +
        `src/repositories/json/json-user-repository.ts`
      - `testing === 'STANDARD'` → `vitest.config.ts` and
        `test/{README.md, tsconfig.json, api/{health,notes}.test.ts, specs/api/notes.spec.md}`
- [x] `src/scaffold/backend/templates/{env-example,gitignore}.ts` — `.env.example` carries the
      typed env vars read by `src/config.ts`; `.gitignore` follows the existing scaffold
      convention (must exclude `.env`, per the security-hardening spec).
- [x] Static fallback for the fullstack case must be written with `app.use()` **without a
      path** — never `app.get('*')`. Express 5's path-to-regexp v8 rejects a bare `'*'`;
      the pathless form works under both Express 4 and 5 (mitigation for R4).
- [x] `src/scaffold/backend/index.ts` — `scaffoldBackend(cart)`, cloned from
      `src/scaffold/react-vite/index.ts:11-67` (spinner → `dirExists` guard → write files →
      best-effort cleanup on error → next-steps output). It composes:
      `getBackendFileMap(cart)` + `getDockerFileMap({ projectName, language, mode: 'backend' })`
      + the root-only files `data/db.json` (`{"notes": []}`) and `README.md`.
      **`data/db.json` is a root builder file and must NOT be inside `getBackendFileMap`** —
      Phase 07 depends on that separation (compose mounts `./data:/app/data` at the fullstack
      root, not under `server/`).
- [x] The generated `README.md` must state the JSON store's limitation explicitly:
      single-process, run one replica. That sentence is the reason the MySQL menu row exists.
- [x] Replace the Phase 03 `not implemented` stub in the backend flow with the real
      `scaffoldBackend(cart)` call (`src/options/backend/index.ts:125-126`).
- [x] `test/helpers/scaffold-backend-fixture.ts` — clone
      `test/helpers/scaffold-fixture.ts:16-38` (`process.chdir(dirname)` + `basename` as
      `projectName`), taking the language from `argv[3]`.

## Verify

- [x] `npm run typecheck` + `npm test` green (existing snapshots unchanged; only the docker
      snapshot changed, for the intended `.dockerignore` / lockfile-fallback lines).
- [x] Fixture end-to-end, all four auth × testing combinations of `NODE_EXPRESS`
      (`npm install`, `npm run build`, and with testing on `npm run test:run` +
      `npx tsc --noEmit -p test`):
      ```
      npx tsx test/helpers/scaffold-backend-fixture.ts "$TMP/be-node" NODE_EXPRESS
      cd "$TMP/be-node" && npm install && npm run build && npm run test:run && node dist/index.js
      ```
      then in another shell: `curl localhost:3000/health` returns a healthy payload
      (run on the NOT_USING/NOT_USING fixture).
- [x] CRUD round-trip against the running fixture:
      `curl -X POST localhost:3000/api/notes -H 'content-type: application/json' -d '{"title":"hi"}'`
      then `curl localhost:3000/api/notes` shows the created note, and `data/db.json` on disk
      contains it.
- [x] Render with `auth: 'NOT_USING'` and grep the whole map: **no** content mentions
      `jwt`/`JWT` anywhere (cart-driven rule, `beaver-conventions/SKILL.md:20`) — asserted by
      `test/backend-filemap.test.ts`.
- Note: Docker was not run (`docker build` / `docker compose up`; no Docker daemon was used).
  Building the image belongs to phase 09; parent accepted this on 2026-11-29. The Dockerfile
  lockfile fallback, `.dockerignore` rules and the `cp .env.example .env` step are covered
  by string assertions only (`test/docker-filemap.test.ts`).

## Deviations from the original plan

- **Port:** the Node default is **3000** (`PORT` in `.env.example`, `src/config.ts`, Dockerfile
  `EXPOSE`), not 8080 (that is the Go/Fiber default). The Verify commands above were corrected.
- **Extra generated files:** `src/validation.ts` (shared note-input validator, one small module,
  no dependency), `src/types.ts` (`Note`/`NoteInput`), and `test/api/auth.test.ts` (emitted only
  when auth is JWT **and** testing is STANDARD; its cases are listed in `test/specs/api/notes.spec.md`).
- **Users file:** with JWT, users live in a sibling `users.json` next to `db.json`
  (separate `JsonStore`). It holds password hashes, so the generated `.gitignore` ignores
  `data/users.json` (JWT only) and `*.tmp`, and the shared `.dockerignore` keeps `**/.env`,
  `**/.env.*` (not `.env.example`), `data/users.json` and `**/*.tmp` out of the image while
  `data/db.json` stays in the build context (seeding needs it).
- **Acceptance fixes (nine defect groups):** note input validation (only `title`/`body`
  picked, repository never lets input replace `id`/`createdAt`); atomic duplicate-email check
  inside `JsonStore.update` (`UserRepository.create` returns `User | null`, email trimmed and
  lower-cased); secret hygiene in the ignore files; Node Dockerfile `npm ci` -> `npm install`
  fallback without a lockfile (also the web stage of the Go fullstack image); Express 5
  `listen` error exits 1; 4xx client errors (malformed JSON 400, body over 100kb 413, bad
  percent-encoding 400) mapped in the error handler; `test/tsconfig.json` overrides `rootDir`
  (TS6059); `JWT_SECRET` ships empty and `loadConfig` rejects missing/empty/under-32-character
  values (this also rules out the old `change-me` placeholder) without printing the value;
  DELETE of an unknown id is 404; relative `STATIC_DIR` is resolved; the npm package name is
  sanitized; invalid `PORT` fails fast with a clear message.
- **Phase 07 follow-up:** the fullstack root `.gitignore` is built there; a requirement line was
  added to `07-fullstack-composition.md`.

## Notes / risks

- Carries **R4** for the Node half. `express` is pinned at `5.1.0` in the design doc while
  the reference `translate` repo uses `4.21.2` — verify the pin resolves and that
  `@types/express` matches the chosen major before finishing. Same for `dotenv` (16.4.7 vs
  the existing 17.x), `supertest`/`@types/supertest`, `tsx` (4.21.0), and `@types/node` (must
  match the `node:22-bookworm-slim` base tag). `typescript` (5.8.3) and `vitest` (3.2.4)
  **reuse** the existing FE pins so the two fullstack halves cannot drift.
  (The implemented pins are in `src/scaffold/backend/templates/node/package-json.ts`; they
  installed and built in all four fixtures. `vitest` 3.2.4 has dev-only audit findings,
  see `backlog/0022`.)
- The `queue` mutex + atomic rename are a deliberate improvement over the `translate` repo,
  which uses unguarded `readFileSync`/`writeFileSync`. Do not regress to sync fs calls.
- Rollback: everything new lives under `src/scaffold/backend/`; restoring the Phase 03 stub
  in the flow file fully disables it.
