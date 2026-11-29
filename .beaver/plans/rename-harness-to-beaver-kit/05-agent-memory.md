---
phase: 05
title: Agent memory bullets and files
status: pending
depends_on: [02, 03, 04]
---

## Goal

No agent memory refers to a renamed path or name (AGENTS.md MEMORY LIFECYCLE).

**Owner:** each agent edits only its own `.agents/memory/<agent>/` (guard blocks cross-agent writes).
Main session does the moves, dispatches the agents one by one and ticks these boxes. The lifecycle
rule's "same change" is met by finishing this phase before any other plan resumes.
**Files:** `.agents/memory/{advisor,dev,docs-writer,planner}/**`.

## Main session actions (before the steps)

```
git mv .agents/memory/advisor/harness-shared-seam.md .agents/memory/advisor/kit-shared-seam.md
git mv .agents/memory/advisor/harness-target-choice.md .agents/memory/advisor/provider-target-choice.md
git mv .agents/memory/advisor/harness-root-discovery-constraint.md .agents/memory/advisor/provider-root-discovery-constraint.md
git rm .agents/memory/advisor/harness-term-blast-radius.md
```

## Steps

- [ ] advisor: `MEMORY.md` links (drop the blast-radius line), `name:` fields and body of the three renamed files, `[[...]]` links, and the remaining files with hits: `dogfood-script-layout`, `error-handling-seams`, `menu-prompt-duplication`, `native-memory-path-mismatch` (drop its link to the removed note), `product-description-prompt`, `project-migrate-command`.
- [ ] dev: `.agents/memory/dev/MEMORY.md` (5 lines: spec path, `KitParams`, `kit-setup.ts`, `buildKitFileMap`, provider).
- [ ] docs-writer: `MEMORY.md`, `basedir-root-discovery-spec-update.md`, `productdescription_field.md`, `scaffolded-basedir-decision.md`.
- [ ] planner: `.agents/memory/planner/MEMORY.md`. Keep real plan slugs such as `plans/.archive/neutral-canonical-harness/`.

## Verify

- `node .beaver/scripts/validate-structure.mjs` -> exit 0.
- PowerShell: `git grep -niI --untracked harness -- .agents/memory | ForEach-Object { $_ -replace 'neutral-canonical-harness|rename-harness-to-beaver-kit','' } | Select-String harness` -> no output.
- `git grep -nE '\[\[harness-' -- .agents/memory` -> no output.

## Notes / risks

- If advisor has no Write/Edit at runtime (read-only in the registry), it returns the exact edits and the main session applies them.
- `.agents/audit.log` is gitignored; leave it. The user's auto-memory under `C:\Users\Admin\.claude\projects\` is outside the repo and this plan.
- Rollback before commit (human): `git restore --staged --worktree .agents/memory`. After commit: `git revert <hash>`.
- Suggested commit: `chore(memory): align agent memory with the Beaver Kit rename`.
