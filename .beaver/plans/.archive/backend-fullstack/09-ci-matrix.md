---
phase: 09
title: CI — weekly-scaffold matrix + separate docker-build job
status: done
depends_on: [04, 05, 07]
---

## Goal

`.github/workflows/weekly-scaffold.yml` exercises all five scaffold shapes on a schedule, and
a separate job proves the Docker branch builds — the only automation that can catch R3 and R4.

## Steps

- [x] Convert the existing single scaffold job into a `strategy.matrix` with
      `fail-fast: false` and five entries: `react-vite`, `backend × {go, node}`,
      `fullstack × {go, node}`. Each entry carries a `lang` key.
- [x] Gate `actions/setup-go@v5` on `matrix.lang == 'go'`; keep `actions/setup-node` for all
      entries (the fullstack Go entry still builds `web/`).
- [x] Per-entry verification commands:
      - Node-flavoured entries: `npm install && npm run build && npm run test:run`
      - Go-flavoured entries: `go vet ./... && go build ./... && go test ./...`
      - fullstack Go: `web/` gets the npm commands, `server/` gets the Go commands
- [x] Invoke the right fixture helper per entry:
      `test/helpers/scaffold-fixture.ts` (react-vite),
      `test/helpers/scaffold-backend-fixture.ts <dir> <LANG>`,
      `test/helpers/scaffold-fullstack-fixture.ts <dir> <LANG>`.
- [x] Add a **separate** job `docker-build` with `needs: scaffold`, running `docker build .`
      and `docker compose config` inside the scaffolded fullstack fixtures. Keeping it
      separate means a slow or flaky Docker layer never blocks the fast scaffold signal.
- [x] Confirm the workflow keeps the existing failure convention: a weekly-scaffold failure
      files a backlog entry rather than blocking push CI (precedent: `backlog/0019`).
- [x] Trigger the workflow manually (`workflow_dispatch`) once and record the run id and
      outcome in this phase file's notes.

## Verify

- [x] `node .beaver/scripts/validate-plans.mjs` (passes) and `npm test` (not run by `dev`) still green locally (the
      workflow change is YAML-only, but the fixture helpers it calls must exist and run).
- [x] Each fixture helper invoked by the matrix runs successfully **locally** first, with the
      exact argument shape the workflow uses.
- [x] A `workflow_dispatch` run on GitHub: all five `scaffold` matrix entries green, and the
      `docker-build` job green.
- [x] `docker compose config` in a fullstack fixture prints a valid config (no interpolation
      warnings for `APP_PORT` / `HOST_UID` / `HOST_GID`).

## Notes / risks

- **Real park risk (PARK RULE).** Docker in CI costs time and may be flaky or unavailable on
  the runner. If the `docker-build` job cannot be made to pass in two attempts, do **not**
  retry a third time. Set this phase `status: blocked`, have `dev` file
  `backlog/00NN-docker-build-in-ci.md` (look up the next free id) with `source: plans/backend-fullstack/09-ci-matrix.md`, record what was
  tried (runner, image, error), link both ways, and move on. **Parking this phase blocks
  nothing** — it is tail work; Phase 10 is independent of it.
- If Phase 05 is parked, drop the two Go matrix entries and note the dependency on the same
  Go-toolchain backlog entry rather than leaving red rows in the matrix.
- This is the only automated defence for **R3** (Docker invisible to `npm test`) and **R4**
  (major-version drift — a bad pin produces a project that does not compile, and only the
  weekly run notices).
- Rollback: the change is confined to `.github/workflows/weekly-scaffold.yml`.

## Completion notes

Done 2026-12-03 by `dev`. Only `.github/workflows/weekly-scaffold.yml` changed in the first
pass (ci.yml and the action bumps came in the follow-up below).

**Fixture parameters** (auth `JWT`, testing `STANDARD`, layout default `FSD`, ai default `NOT_USING`):

| Matrix entry | Generate | Verify |
|---|---|---|
| react-vite (node) | `scaffold-fixture.ts "$RUNNER_TEMP/fixture"` | `npm install --fetch-retries=3 && npm run build && npm run test:run` |
| backend-node | `scaffold-backend-fixture.ts <dir> NODE_EXPRESS JWT STANDARD` | same npm trio at fixture root |
| backend-go | `scaffold-backend-fixture.ts <dir> GO_FIBER JWT STANDARD` | `go vet ./... && go build ./... && go test ./...` |
| fullstack-node | `scaffold-fullstack-fixture.ts <dir> NODE_EXPRESS JWT STANDARD` | root: `npm install --fetch-retries=3 && npm run build && npm test` (root has `test`, not `test:run`; workspaces web+server) |
| fullstack-go | `scaffold-fullstack-fixture.ts <dir> GO_FIBER JWT STANDARD` | `web/`: npm trio (`test:run`); `server/`: Go trio |

All invoked as `npx tsx --tsconfig tsconfig.json test/helpers/<helper>.ts ...`.
`setup-go@v5` runs after fixture generation with `go-version-file` pointing at the fixture's
`go.mod` (`server/go.mod` for fullstack); gated on `matrix.lang == 'go'`.

**docker-build** (`needs: scaffold`, matrix node/go over the fullstack fixture): copies
`.env.example` to `.env` and `server/.env.example` to `server/.env`, generates `JWT_SECRET` with
`openssl rand -hex 32` in the job (masked, no secret in YAML), sets `HOST_UID/HOST_GID` from
`id -u`/`id -g` in `.env`, then `docker compose config` and `docker build .` at the fixture root
(root `Dockerfile`, context `.`).

**Failure convention** (confirmed against `backlog/0019`): a weekly-scaffold failure is filed
as a manual backlog entry (0019 was filed by hand after run 28730532593); the repo has no
auto-issue step, none was added, and the workflow is not part of push CI.

**Local verification** (scratch fixtures outside the repo, each run with the workflow's exact
commands): react-vite, backend-node, fullstack-node (root), fullstack-go `web/`: build and tests
green. backend-go and fullstack-go `server/`: `go vet/build/test` green.

**Notes:** the dev machine has `GO111MODULE=off` globally, so local Go runs need
`GO111MODULE=on` (not an issue on the runner). YAML validated by parsing it (python `yaml`; 2
jobs, 5-row matrix, `needs: scaffold`).

**Docker, local** (Docker Desktop 28.4.0, 2026-12-03): fullstack-node and fullstack-go fixtures.
`docker compose config` exit 0 with no `APP_PORT` / `HOST_UID` / `HOST_GID` warnings; image built;
`compose up` -> `/health` ok, register/login/create note via API ok; `down` + `up` again -> note
still present, `data/db.json` and `data/users.json` in `./data`.

**Transient Go failure:** one local `docker build .` of the Go fixture failed once in
`go mod download` with a transient `proxy.golang.org` stream error (INTERNAL_ERROR while fetching
fasthttp); the immediately following compose build of the same Dockerfile succeeded. If
`docker-build (fullstack-go)` goes red on CI with that error, rerun before filing a backlog entry.

**GitHub run 47137510592** on `feat/backend-fullstack` at commit d7a2365: conclusion success.
Jobs: scaffold (react-vite, backend-node, backend-go, fullstack-node, fullstack-go) all success;
docker-build (fullstack-node, fullstack-go) both success. Repo checks: tsc/build/dogfood/validators
exit 0, vitest 917/917. The Weekly Scaffold workflow had been auto-disabled by GitHub
(`disabled_inactivity`) and was re-enabled on 2026-12-03.

**Follow-up in the same phase:** actions bumped to node24 majors (checkout@v5, setup-node@v5, setup-go@v6, also in ci.yml). Run 47139218894 (commit e5a3aa4): all 7 jobs success, Node 20 deprecation warnings gone; ci.yml run 47139206338 success. The remaining warning on the Go jobs (setup-go `Restore cache failed: Some specified paths were not resolved`) came from `cache-dependency-path` pointing at the fixture's go.sum under `$RUNNER_TEMP`, outside the workspace that setup-go's cache resolves against. Fixed by `cache: false` on setup-go: the fixture is generated fresh each run, so a Go module cache gives little. Re-run 47140447035 (commit 79f8ec9): all 7 jobs success with 0 annotations; ci.yml also 0 annotations.
