---
phase: 09
title: CI — weekly-scaffold matrix + separate docker-build job
status: pending
depends_on: [04, 05, 07]
---

## Goal

`.github/workflows/weekly-scaffold.yml` exercises all five scaffold shapes on a schedule, and
a separate job proves the Docker branch builds — the only automation that can catch R3 and R4.

## Steps

- [ ] Convert the existing single scaffold job into a `strategy.matrix` with
      `fail-fast: false` and five entries: `react-vite`, `backend × {go, node}`,
      `fullstack × {go, node}`. Each entry carries a `lang` key.
- [ ] Gate `actions/setup-go@v5` on `matrix.lang == 'go'`; keep `actions/setup-node` for all
      entries (the fullstack Go entry still builds `web/`).
- [ ] Per-entry verification commands:
      - Node-flavoured entries: `npm install && npm run build && npm run test:run`
      - Go-flavoured entries: `go vet ./... && go build ./... && go test ./...`
      - fullstack Go: `web/` gets the npm commands, `server/` gets the Go commands
- [ ] Invoke the right fixture helper per entry:
      `test/helpers/scaffold-fixture.ts` (react-vite),
      `test/helpers/scaffold-backend-fixture.ts <dir> <LANG>`,
      `test/helpers/scaffold-fullstack-fixture.ts <dir> <LANG>`.
- [ ] Add a **separate** job `docker-build` with `needs: scaffold`, running `docker build .`
      and `docker compose config` inside the scaffolded fullstack fixtures. Keeping it
      separate means a slow or flaky Docker layer never blocks the fast scaffold signal.
- [ ] Confirm the workflow keeps the existing failure convention: a weekly-scaffold failure
      files a backlog entry rather than blocking push CI (precedent: `backlog/0019`).
- [ ] Trigger the workflow manually (`workflow_dispatch`) once and record the run id and
      outcome in this phase file's notes.

## Verify

- [ ] `node .beaver/scripts/validate-plans.mjs` and `npm test` still green locally (the
      workflow change is YAML-only, but the fixture helpers it calls must exist and run).
- [ ] Each fixture helper invoked by the matrix runs successfully **locally** first, with the
      exact argument shape the workflow uses.
- [ ] A `workflow_dispatch` run on GitHub: all five `scaffold` matrix entries green, and the
      `docker-build` job green.
- [ ] `docker compose config` in a fullstack fixture prints a valid config (no interpolation
      warnings for `APP_PORT` / `HOST_UID` / `HOST_GID`).

## Notes / risks

- **Real park risk (PARK RULE).** Docker in CI costs time and may be flaky or unavailable on
  the runner. If the `docker-build` job cannot be made to pass in two attempts, do **not**
  retry a third time. Set this phase `status: blocked`, have `dev` file
  `backlog/00NN-docker-build-in-ci.md` (next free id after any Phase 05 entry — **0021/0022**
  at time of writing) with `source: plans/backend-fullstack/09-ci-matrix.md`, record what was
  tried (runner, image, error), link both ways, and move on. **Parking this phase blocks
  nothing** — it is tail work; Phase 10 is independent of it.
- If Phase 05 is parked, drop the two Go matrix entries and note the dependency on the same
  Go-toolchain backlog entry rather than leaving red rows in the matrix.
- This is the only automated defence for **R3** (Docker invisible to `npm test`) and **R4**
  (major-version drift — a bad pin produces a project that does not compile, and only the
  weekly run notices).
- Rollback: the change is confined to `.github/workflows/weekly-scaffold.yml`.
