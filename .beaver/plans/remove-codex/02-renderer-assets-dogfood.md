---
phase: 02
title: Renderer, shipped assets, tests and dogfood (atomic)
status: pending
depends_on: [01]
---

**Owners:** `dev`, with main-session steps marked **[main]**. One atomic commit: assets, the code that
reads them, the tests and the dogfood copies are only consistent together. Intermediate red is expected.

## Goal

`buildKitFileMap` has no provider concept, the Codex files are gone from assets and dogfood, and the
Claude render is unchanged except for two comment blocks.

## Steps

- [ ] **[dev]** Save BEFORE renders of `buildKitFileMap` (throwaway script under `test/`): `beaverParams`
  with `provider: 'claude'`, `baseDir` `''` and `'.beaver'`, testing off and on.
- [ ] **[dev]** `src/scaffold/shared/kit-setup.ts`: remove `KitParams.provider`, `wantClaude`, `wantCodex`,
  the `codexOnly` block, and the `adapterNotesParts` / `adapterNotes` code. Merge `claudeOnly`
  into the single file list unconditionally (same order). Emit test-writer on `params.testing` alone.
  Rewrite the comments that name Codex, modes or both adapters. Keep `AGENTS`, `TEST_WRITER_DEF`, `kb()`,
  `devWriteScope`, `testWriteScope`.
- [ ] **[dev]** `kit-assets/AGENTS.md`: replace the `adapterNotes` token with the existing Claude Code
  paragraph, verbatim (unescape the backticks). Keep the heading.
- [ ] **[dev]** Remove `provider: 'claude'` from the five adapters listed in phase 01, and `provider: 'both'`
  from `test/helpers/beaver-params.ts`. In that file also drop `'.codex/'` from `REGEN_PREFIXES`
  and the `.codex/` and "skill twins" wording from comments.
- [ ] **[dev]** Comments only: `kit-assets/scripts/agent-guard-core.mjs` (header names both adapters) and
  `kit-assets/scripts/audit-log.mjs` (names the two Codex scripts). No logic change.
  `docs-first-reminder.sh` names no vendor ("The provider runs this"): leave it.
- [ ] **[dev]** Delete by name, with `fs.unlinkSync`, these 10 files under `kit-assets/.codex/`: `hooks.json`,
  `agents/advisor.toml`, `agents/dev.toml`, `agents/docs-writer.toml`, `agents/planner.toml`,
  `agents/scout.toml`, `scripts/agent-guard-codex.mjs`, `scripts/codex-permission-guard.mjs`,
  `scripts/codex-subagent-start.mjs`, `scripts/codex-subagent-stop.mjs`. Then `fs.rmdirSync` on
  `agents`, `scripts`, `kit-assets/.codex`.
- [ ] **[dev]** Delete `test/codex-permission-guard.test.ts`. `test/helpers/prepare-guard-dir.ts`: drop the two
  Codex fields, paths, writes, the `.codex/scripts` mkdir and the comment references.
- [ ] **[dev]** `test/audit-log.test.ts`: delete the first test (Codex guard, "unknown"); point the allow test at
  `guard.agentGuard` with `planner` writing `plans/x.md` (2 tests).
  `test/golden-dogfood.test.ts`: drop `.codex/` from the header comment.
- [ ] **[dev]** `test/parse-emitted.test.ts`: remove the `smol-toml` import, TOML loop and provider; the sanity
  test checks JSON only; rename the describe (2 tests). Run `npm uninstall smol-toml` (updates
  `package.json` and `package-lock.json`; no other change expected).
- [ ] **[dev]** `test/filemap-snapshots.test.ts`: replace the provider matrix with two combos, `no-testing` and
  `testing`; keep structure (2), full content for `testing` (1), no-duplicate (2); delete the four
  codex/claude invariants. `test/validator-selftest.test.ts`: drop `provider: 'both'` (3 uses,
  comments and describe title included); still 14 tests.
- [ ] **[dev]** `npx vitest run test/filemap-snapshots.test.ts -u`; review the snapshot: exactly 3 entries, no Codex path.
- [ ] **[main]** Delete by name the same 10 relative files under `.codex/` (list above), then its empty
  directories. Delete the two tracked links `.agents/skills/beaver-conventions` and
  `.agents/skills/beaver-docs`: `fs.lstatSync` each, remove the link only and never its target
  (`unlinkSync`; on Windows a directory link may need `rmdirSync`), then the empty
  `.agents/skills`. Delete the `.codex/** text eol=lf` line in `.gitattributes`.
- [ ] **[main]** Run `npx tsx test/helpers/regen-dogfood.ts`. Regen and `--check` only **report** orphans, they
  never delete; with the prefix dropped a leftover `.codex/` would not be reported at all,
  so check the directory by hand (Verify).
- [ ] **[dev]** Save AFTER renders, diff with BEFORE, delete throwaway files by name.

## Verify

- BEFORE/AFTER: same path list; only `agent-guard-core.mjs` and `audit-log.mjs` differ, in comments only.
- `npm run typecheck` and `npm run build` exit 0. `npm test`: 103 tests / 9 files (computed), no obsolete
  snapshots. Per file: golden 24, agent-guard-core 14, audit-log 2, interpolate 7, parse-emitted 2,
  filemap 5, validator-selftest 14, kit-only-rerun 8, docker 27.
- `regen-dogfood.ts --check`: 23 rendered, 0/0/0. `npm pack --dry-run`: 28 files, none under `.codex`.
- `.codex`, `kit-assets/.codex` and `.agents/skills` do not exist (check with `fs.lstatSync`, because
  `existsSync` is false for a broken link).
- `git diff --stat -- .claude` is empty. `AGENTS.md` loses only the Codex paragraph.
- `node .beaver/scripts/validate-structure.mjs` and `validate-plans.mjs` exit 0.
- `git grep -niE "codex|smol-toml|wantClaude|adapterNotes|provider: '" -- src kit-assets test .claude .beaver/scripts AGENTS.md CLAUDE.md .gitattributes package.json package-lock.json`
  prints only: the Codex-preservation test in `test/kit-only-rerun.test.ts`, vitest's `provider: 'v8'` in
  `src/scaffold/react-vite/templates/testing-setup.ts`, and `.claude/settings.local.json` if tracked.

## Notes / risks

- `test/kit-only-rerun.test.ts` (8) must need no edit here.
- Do not touch the `appendAuditLog` "unknown" fallback: an old project's Codex guard still imports it.
- `.claude/settings.json` (asset and dogfood) has no Codex entry in hooks or permissions; `.github/`
  has none either.
- If an extra file sits in `.codex/`, it is the user's: stop and report.

Commit message (human): `feat!: remove the Codex renderer, assets and dogfood adapters`.
