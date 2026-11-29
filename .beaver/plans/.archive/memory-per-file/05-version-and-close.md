---
phase: 05
title: Minor version bump, backlog first-touch, final verification
status: done
depends_on: [01, 02, 03, 04]
---

**Owner:** `dev`.

## Goal

`package.json` is at the next minor version, the follow-up backlog entry exists, and the full
verification suite passes on the final tree.

## Steps

- [x] Bump the version: `npm version minor --no-git-tag-version` (2.0.4 → 2.1.0, or next minor
  if `package.json` moved on); confirm `package.json` and `package-lock.json` agree.
  (Done: both 2.1.0; lockfile diff is the two version lines.)
- [x] File the CI-paths backlog entry exactly as specified in 00-overview §"First-touch dev
  tasks" (next free id, `source: plans/memory-per-file/00-overview.md`). (Filed: `backlog/0023-ci-stale-validator-paths.md`.)
- [x] Run `npm run typecheck && npm run build && npm test`. (133 tests, 9 files, all green.)
- [x] Run `npx tsx test/helpers/regen-dogfood.ts --check`, `node .beaver/scripts/validate-structure.mjs`,
  `node .beaver/scripts/validate-plans.mjs`, `node .beaver/scripts/lint-docs-frontmatter.mjs`.
  (All pass; regen: 33 rendered, 0 differing.)
- [x] Scaffold smoke test: render a react-vite fixture with `ai` enabled into a tmp dir (e.g. via
  `test/helpers/scaffold-fixture.ts`), then inside it run `node .beaver/scripts/build-memory-index.mjs`
  (no diff) and `node .beaver/scripts/validate-structure.mjs` (exit 0, no WARN); confirm no
  `.claude/agents/*.md` contains `memory: project`.
- [x] Fill in the Completion handoff below (actual commit messages, any deviations).

## Verify

- Every command in steps 3–5 exits 0; validate-structure prints no memory WARN.
- `validate-plans.mjs` shows no warnings for `plans/memory-per-file/`.
- `node -p "require('./package.json').version"` prints the new minor version.

## Notes / risks

- **The bump does not authorise a release.** Do not `npm publish` while any enabled Backend or
  Fullstack menu path still throws "not implemented yet" (paths in 00-overview §Sequencing).
- `npm version` without `--no-git-tag-version` would commit + tag — agents never commit.
- If backend-fullstack has already bumped `package.json` concurrently, bump minor from whatever
  is there and note it in the handoff.

## Completion handoff

**Deviations (2026-11-29).** No per-phase commits were made during execution (the human commits later), and phases
01/02 share files, so commit by path in four groups: code and assets (01+02 and the two 03 comments), agent memory,
spec, then version/backlog/tracker. Phase 03 ran as subagents of the main session. Stale-index text, plans README and
retro skill use the scriptsDir token (the plan text said scripts/). Fresh advisor run confirmed: no Write/Edit.
Post-plan fix (user-approved): the --ai flow used to overwrite MEMORY.md with the seed on a rerun; kit-only now
creates it only when missing (src/scaffold/kit-only/index.ts, test/kit-only-rerun.test.ts; suite is 140 tests).

All phases done — this plan is ready to close. To finish:
1. Stage the changes (`commit_boundary: per-phase` — one commit per phase). Suggested messages:
   - 01: `feat(memory): build-memory-index script + per-file memory validation`
   - 02: `feat(memory): per-file seed, MEMORY-FIRST onboarding, drop memory: project`
   - 03: `chore(memory): migrate agent memory to per-file entries`
   - 04: `docs(beaver-kit): per-file agent memory lifecycle`
   - 05: `2.1.0` (version) + `chore: file backlog for stale CI validator paths`
2. Commit.
3. Run a memory retro on the executing agents' entries (dev, docs-writer, planner; advisor
   returns its changes, the main session writes them) per `.beaver/plans/README.md` §Plan lifecycle.
4. Archive the plan: `git mv .beaver/plans/memory-per-file/ .beaver/plans/.archive/memory-per-file/`
5. Commit the archive move, e.g. `chore: archive plan memory-per-file`.
6. Resume `plans/backend-fullstack/` at phase 04; its phases 06/08 copy the new onboarding text.
