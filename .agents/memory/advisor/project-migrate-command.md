---
name: project-migrate-command
description: No auto-migrator for already-scaffolded projects - no version stamp; --ai overwrites kit files except memory indexes, no diff or backup
type: decision
keywords: [migrate, update, scaffolded-project, kit-only, basedir, overwrite]
updated: 2026-11-29
---

Question raised 2026-07-11: should beaver auto-upgrade old scaffolded projects to a new folder
structure? Advice: no general auto-migrator.

- Scaffolded projects carry no beaver version or options stamp, so a migrator cannot know the
  source state; it would have to diff or guess. This is the decisive point.
- Two structures get conflated: (a) user app code in `src/` is user-owned, never touch it;
  (b) kit and knowledge-base files are beaver-authored and regenerable.
- All five `buildKitFileMap` callers now pass `baseDir = '.beaver'`. Re-applying the kit to a
  project with root `docs/`, `plans/`, `backlog/`, `scripts/` writes a `.beaver/` tree beside
  them; `scaffoldKitOnly` moves and deletes nothing.
- `beaver --ai` (kit-only) already re-emits the kit, but as the skeleton kit, and overwrites
  existing kit files (including `AGENTS.md`) with no diff or backup. Sole exception:
  `writeKitFile` in `src/scaffold/kit-only/index.ts` creates `.agents/memory/<agent>/MEMORY.md`
  with `wx` and ignores EEXIST, so an existing index (legacy bullets or generated) is kept.
- The overwrite includes `.claude/settings.json`: a rerun delivers the current permission rules
  and both guard hooks, and drops any custom rule or hook the user added there. Personal rules
  belong in `.claude/settings.local.json`, which the kit never writes.
- `beaver update` is taken: it is the npm self-update of the CLI (cli-update spec).

**Why:** minimum change, and never overwrite non-pristine user code.

**How to apply:** if revisited, scope it to a read-only diff report for kit files only (dev,
after a docs-writer spec). Route structural moves to a migration-guide doc, not code.
