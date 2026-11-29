---
phase: 04
title: Update the pending plans and open backlog
status: pending
depends_on: [02, 03]
---

## Goal

Executors of backend-fullstack 04-10 and memory-per-file 01-05 find only names that exist.

**Owner:** dev (has `.beaver/plans/` and `.beaver/backlog/`); main session does the moves.
**Files:** the pending phase files and overviews of both plans; `.beaver/backlog/0009-error-handling-part2.md`.

## Main session actions (before the steps)

```
git mv .beaver/plans/backend-fullstack/06-backend-harness-adapter.md .beaver/plans/backend-fullstack/06-backend-kit-adapter.md
git mv .beaver/plans/backend-fullstack/08-fullstack-harness-adapter.md .beaver/plans/backend-fullstack/08-fullstack-kit-adapter.md
```

## Steps

- [ ] `backend-fullstack/00-overview.md`: update pending-work names/paths (planned new files become `kit-setup.ts`, `kit-only/`), rows 06 and 08 slugs. Row 01 keeps `harness-write-scope-params` (done file). Do not change any status or step count.
- [ ] `backend-fullstack/04`, `06`, `07`, `08`, `10`: names, paths, titles and prose per the mapping (`getBackendKitFileMap`, `getFullstackKitFileMap`, "kit-shaped"). In `10` the suggested commit texts for 04-10 use "kit"; its three lines for phases 01-03 are replaced by "phases 01-03: already committed at Gate 0 of plan 0020".
- [ ] `memory-per-file/00-overview.md`: replace decision 5 with "Names are already the post-rename ones (plan 0020, executed first by user decision): `kit-assets/`, `kit-setup.ts`." Remove the rename from Non-goals; update the sequencing section (rename first), paths, and the spec path. Leave its backlog numbering alone.
- [ ] `memory-per-file/01`, `02`, `04`, `05`: paths, Verify commands, spec path, commit text. `03` has no occurrence; re-check it anyway for memory file names renamed in phase 05.
- [ ] `.beaver/backlog/0009-error-handling-part2.md:15`: `src/options/kit-only/index.ts`. The other open entries (0010, 0021, 0022) have no occurrence.
- [ ] Run the Verify commands.

## Verify

- `node .beaver/scripts/validate-plans.mjs` -> exit 0, no "phase file not found" and no status mismatch for either plan.
- `git grep -niI harness -- .beaver/plans/backend-fullstack .beaver/plans/memory-per-file ':(exclude).beaver/plans/backend-fullstack/0[123]-*'` -> only row 01's slug `harness-write-scope-params` and, if cited, archive slugs or `rename-harness-to-beaver-kit`.
- `git diff --name-only HEAD -- .beaver/plans/.archive '.beaver/plans/backend-fullstack/0[123]-*'` -> no output.
- `git diff --name-only HEAD -- .beaver/backlog` -> only 0009.
- `npx tsx test/helpers/regen-dogfood.ts --check` -> clean.

## Notes / risks

- Line numbers cited in both plans are approximate; anchor on content. Do not change any scope or decision other than decision 5 and the sequencing sentences.
- Rollback before commit (human): `git restore --staged --worktree .beaver/plans/backend-fullstack .beaver/plans/memory-per-file .beaver/backlog`. After commit: `git revert <hash>`.
- Suggested commit: `docs(plans): align pending plans and backlog with the Beaver Kit rename`.
