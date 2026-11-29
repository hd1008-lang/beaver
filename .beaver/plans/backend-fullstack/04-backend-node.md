---
phase: 04
title: Backend × Node templates, getBackendFileMap, scaffoldBackend
status: pending
depends_on: [02, 03]
---

## Goal

`Backend API` + `NODE_EXPRESS` scaffolds a project that installs, builds, tests and serves
`/health` — rendered with `ai: 'NOT_USING'` for now (the harness adapter lands in Phase 06).

## Steps

- [ ] `src/scaffold/backend/templates/backend-map.ts` — `getBackendFileMap(cart: BackendCore): FileMap`,
      the single entry point shared by this project type and by Fullstack (Phase 07). It
      dispatches on `cart.language` with a `switch`, so the Go branch (Phase 05) can be
      parked without blocking anything here.
- [ ] `src/scaffold/backend/templates/node/*.ts` — pure string-returning template functions:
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
- [ ] Repository contract (this is what makes MySQL a drop-in — do not "simplify" it to
      sync methods): `list/get/create/update/remove` all return `Promise`, `get`/`update`
      return `| null` to signal not-found out of band.
      `src/repositories/json/json-store.ts` implements `JsonStore<T>` with
      (a) `private queue: Promise<unknown>` as a 3-line in-process mutex serialising
      read-modify-write, always reassigned with `.catch(() => {})` so one error cannot wedge
      the chain, and (b) `writeAtomic` = write `${filePath}.${pid}.tmp` then `rename`.
      IDs come from `crypto.randomUUID()` — do not add a uuid dependency.
- [ ] Wiring: `createApp({ notes: NoteRepository })` in `src/app.ts`; `src/index.ts` is the
      **only** place that constructs
      `new JsonNoteRepository(new JsonStore(config.dbPath, { notes: [] }))`.
- [ ] Conditional slices, all cart-driven (no option's artefacts may appear when it is off):
      - `auth === 'JWT'` → `src/auth/jwt.ts`, `src/middleware/require-auth.ts`,
        `src/routes/auth.ts`, `src/repositories/user-repository.ts` +
        `src/repositories/json/json-user-repository.ts`
      - `testing === 'STANDARD'` → `vitest.config.ts` and
        `test/{README.md, tsconfig.json, api/{health,notes}.test.ts, specs/api/notes.spec.md}`
- [ ] `src/scaffold/backend/templates/{env-example,gitignore}.ts` — `.env.example` carries the
      typed env vars read by `src/config.ts`; `.gitignore` follows the existing scaffold
      convention (must exclude `.env`, per the security-hardening spec).
- [ ] Static fallback for the fullstack case must be written with `app.use()` **without a
      path** — never `app.get('*')`. Express 5's path-to-regexp v8 rejects a bare `'*'`;
      the pathless form works under both Express 4 and 5 (mitigation for R4).
- [ ] `src/scaffold/backend/index.ts` — `scaffoldBackend(cart)`, cloned from
      `src/scaffold/react-vite/index.ts:11-67` (spinner → `dirExists` guard → write files →
      best-effort cleanup on error → next-steps output). It composes:
      `getBackendFileMap(cart)` + `getDockerFileMap({ projectName, language, mode: 'backend' })`
      + the root-only files `data/db.json` (`{"notes": []}`) and `README.md`.
      **`data/db.json` is a root builder file and must NOT be inside `getBackendFileMap`** —
      Phase 07 depends on that separation (compose mounts `./data:/app/data` at the fullstack
      root, not under `server/`).
- [ ] The generated `README.md` must state the JSON store's limitation explicitly:
      single-process, run one replica. That sentence is the reason the MySQL menu row exists.
- [ ] Replace the Phase 03 `not implemented` stub in the backend flow with the real
      `scaffoldBackend(cart)` call.
- [ ] `test/helpers/scaffold-backend-fixture.ts` — clone
      `test/helpers/scaffold-fixture.ts:16-38` (`process.chdir(dirname)` + `basename` as
      `projectName`), taking the language from `argv[3]`.

## Verify

- [ ] `npm run typecheck` + `npm test` green (existing snapshots unchanged).
- [ ] Fixture end-to-end:
      ```
      npx tsx test/helpers/scaffold-backend-fixture.ts "$TMP/be-node" NODE_EXPRESS
      cd "$TMP/be-node" && npm install && npm run build && npm run test:run && node dist/index.js
      ```
      then in another shell: `curl localhost:8080/health` returns a healthy payload.
- [ ] CRUD round-trip against the running fixture:
      `curl -X POST localhost:8080/api/notes -H 'content-type: application/json' -d '{"title":"hi"}'`
      then `curl localhost:8080/api/notes` shows the created note, and `data/db.json` on disk
      contains it.
- [ ] Render with `auth: 'NOT_USING'` and grep the whole map: **no** content mentions
      `jwt`/`JWT` anywhere (cart-driven rule, `beaver-conventions/SKILL.md:20`).

## Notes / risks

- Carries **R4** for the Node half. `express` is pinned at `5.1.0` in the design doc while
  the reference `translate` repo uses `4.21.2` — verify the pin resolves and that
  `@types/express` matches the chosen major before finishing. Same for `dotenv` (16.4.7 vs
  the existing 17.x), `supertest`/`@types/supertest`, `tsx` (4.21.0), and `@types/node` (must
  match the `node:22-bookworm-slim` base tag). `typescript` (5.8.3) and `vitest` (3.2.4)
  **reuse** the existing FE pins so the two fullstack halves cannot drift.
- The `queue` mutex + atomic rename are a deliberate improvement over the `translate` repo,
  which uses unguarded `readFileSync`/`writeFileSync`. Do not regress to sync fs calls.
- Rollback: everything new lives under `src/scaffold/backend/`; restoring the Phase 03 stub
  in the flow file fully disables it.
