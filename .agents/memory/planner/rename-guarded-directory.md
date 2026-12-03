---
name: rename-guarded-directory
description: When renaming a directory in an agent's writeScope, edit its contents BEFORE the move; the live guard lags until regen
type: gotcha
keywords: [rename, git-mv, writescope, guard, regen]
updated: 2026-12-03
---

When a plan renames a directory listed in an agent's `writeScope`, order the steps so the owner edits the file contents before the move (or regen runs first).

**Why:** the live guard `.beaver/scripts/agent-guard-core.mjs` (`WRITE_SCOPES`) is a rendered copy. Until `npx tsx test/helpers/regen-dogfood.ts` runs, the owner is denied on the new path. The `git mv` itself is a human action (see "Agents mark, humans commit" in `.beaver/plans/README.md`). Example: `.beaver/plans/.archive/rename-harness-to-beaver-kit/02-kit-code-assets-tests.md`.
