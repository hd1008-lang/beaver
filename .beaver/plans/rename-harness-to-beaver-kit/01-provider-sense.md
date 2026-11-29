---
phase: 01
title: Rename the provider sense (no path changes)
status: pending
depends_on: []
---

## Goal

Every occurrence in code, tests and assets that means Claude Code/Codex says "provider". Paths,
file names and kit-sense identifiers do not change yet.

**Owner:** dev. **Files:** `src/scaffold/**`, `src/options/**/constants`, `src/options/harness-only/index.ts`,
`test/**`, `harness-assets/scripts/{agent-guard-core.mjs,docs-first-reminder.sh}`, regen output.

## Steps

- [ ] Confirm Gate 0 in `00-overview.md` is satisfied, then read `.beaver/docs/features/ai-harness/ai-harness.spec.en.md`.
- [ ] `src/scaffold/shared/harness-setup.ts`: rename field, destructured local and comparisons `harness` -> `provider`; change provider-sense comments ("harness mode", "both harnesses", "harness-neutral", "harness includes claude/codex", "Claude harness is included"). Keep the path `plans/neutral-canonical-harness/` in comments (real archive slug).
- [ ] Rename `aiToHarness` -> `aiToProvider` and the `harness:` argument in `src/scaffold/{react-vite,chrome-extension}/templates/harness-setup.ts` and `src/scaffold/harness-only/templates/{react-vite,chrome-extension,generic}-skeleton.ts`.
- [ ] "Full dual-harness:" -> "Full dual-provider:" in `src/options/{backend,chrome-extension,react-vite,harness-only}/constants/index.ts`; "Choose an AI harness:" -> "Choose an AI provider:" in `src/options/harness-only/index.ts`.
- [ ] Tests: `harness:` -> `provider:`, `HARNESSES` -> `PROVIDERS` and related local names/comments in `test/filemap-snapshots.test.ts`, `test/parse-emitted.test.ts`, `test/validator-selftest.test.ts`, `test/helpers/{beaver-params,scaffold-fixture}.ts`.
- [ ] Assets (while `harness-assets/` is still in dev's scope): "provider-neutral path" in `harness-assets/scripts/agent-guard-core.mjs:45`; "The provider runs this on every user prompt" in `harness-assets/scripts/docs-first-reminder.sh:4`. These two lines are the only hits in the assets directory.
- [ ] Run `npx tsx test/helpers/regen-dogfood.ts`, then `npx vitest run -u`, and review the diffs below.

## Verify

From repo root (PowerShell):

- `npm run typecheck` -> exit 0.
- `npm test` -> 124 passed, 9 files.
- `npx tsx test/helpers/regen-dogfood.ts --check` -> 0 differing / 0 missing / 0 orphaned.
- `npm run build` -> exit 0.
- `git diff --stat -- .beaver/scripts AGENTS.md .claude .codex` -> only `agent-guard-core.mjs` and `docs-first-reminder.sh`, one line each.
- `git diff -U0 -- test/__snapshots__` -> exactly two changed lines (guard comment, reminder comment).
- `git grep -nE '\bharness:|aiToHarness|HARNESSES|[Dd]ual.harness|harness-neutral' -- src test harness-assets` -> no output.

## Notes / risks

- Snapshot names use the values `claude`/`codex`/`both`, so no snapshot keys change. A key change means a mistake.
- Rollback before commit (human; tree was clean at Gate 0): `git restore --staged --worktree src test harness-assets .beaver/scripts`. After commit: `git revert <hash>`.
- Suggested commit: `refactor: rename harness to provider where it means Claude Code/Codex`.
