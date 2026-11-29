---
name: rename-guarded-directory
description: When renaming a directory in an agent's writeScope, edit its contents BEFORE the move; the live guard lags until regen
type: gotcha
keywords: [rename, git-mv, writescope, guard, regen]
updated: 2026-11-29
---

When a plan renames a directory listed in an agent's `writeScope`, edit its file contents before the move (or run regen first).

**Why:** the live guard (`.beaver/scripts/agent-guard-core.mjs`) is a rendered copy; until regen the owner is denied on the new path.

**How to apply:** put `git mv` under a "Main session actions" heading, never in a checkbox. Example: `.beaver/plans/.archive/rename-harness-to-beaver-kit/02-kit-code-assets-tests.md`.
