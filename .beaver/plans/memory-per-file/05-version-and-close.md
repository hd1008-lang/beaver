---
phase: 05
title: Minor version bump, backlog first-touch, final verification
status: pending
depends_on: [01, 02, 03, 04]
---

**Owner:** `dev`.

## Goal

`package.json` is at the next minor version, the follow-up backlog entry exists, and the full
verification suite passes on the final tree.

## Steps

- [ ] Bump the version: `npm version minor --no-git-tag-version` (2.0.4 → 2.1.0, or next minor
  if `package.json` moved on); confirm `package.json` and `package-lock.json` agree.
- [ ] File the CI-paths backlog entry exactly as specified in 00-overview §"First-touch dev
  tasks" (next free id, `source: plans/memory-per-file/00-overview.md`).
- [ ] Run `npm run typecheck && npm run build && npm test`.
- [ ] Run `npx tsx test/helpers/regen-dogfood.ts --check`, `node .beaver/scripts/validate-structure.mjs`,
  `node .beaver/scripts/validate-plans.mjs`, `node .beaver/scripts/lint-docs-frontmatter.mjs`.
- [ ] Scaffold smoke test: render a react-vite fixture with `ai` enabled into a tmp dir (e.g. via
  `test/helpers/scaffold-fixture.ts`), then inside it run `node scripts/build-memory-index.mjs`
  (no diff) and `node scripts/validate-structure.mjs` (exit 0, no WARN); confirm no
  `.claude/agents/*.md` contains `memory: project`.
- [ ] Fill in the Completion handoff below (actual commit messages, any deviations).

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
