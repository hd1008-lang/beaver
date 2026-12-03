---
phase: 04
title: Amend backend-fullstack, bump to 3.0.0, final verification
status: done
depends_on: [01, 02, 03]
---

**Owners:** `dev`, with **[main]** steps.

## Goal

No pending plan can reintroduce Codex, the version is 3.0.0, and the packed CLI is proven Claude-only.

## Steps

- [x] **[dev]** Amend `.beaver/plans/backend-fullstack/00-overview.md`: replace the non-goal "Refactoring
  `aiToProvider`" with "Reintroducing a provider choice: plan 0021 removed `KitParams.provider` and
  `aiToProvider`; adapters call `buildKitFileMap` directly." Touch nothing else there
  (phase 01-03 rows, the phase-04 row and Risks stay).
- [x] **[dev]** Amend `06-backend-kit-adapter.md`: delete the "Duplicate `aiToProvider` verbatim ..." sentence; in
  Verify delete the `.codex/agents/dev.toml` `scopeList` half (and "both consumers"), keeping the
  guard check. Retarget `KIT_MENU_PROJECT_TYPE`, `getFileMap`, `TEST_WRITER_DEF` and the
  full-content snapshot anchors by symbol, since line numbers moved.
- [x] **[dev]** Amend `08-fullstack-kit-adapter.md`: drop the `\.codex/` alternative from the path regex; delete the
  `.codex/agents/dev.toml` half of Verify; same symbol anchors. Phases 05, 07, 09, 10 need no
  Codex edit (their "both" is ordinary English); re-grep to confirm. Step totals stay equal.
- [x] **[dev]** File the backlog entry of 00-overview "First-touch dev tasks" (next free id).
- [x] **[dev]** `npm version 3.0.0 --no-git-tag-version`; `package.json` and `package-lock.json` agree.
  If the version is no longer 2.1.0, report before bumping.
- [x] **[main]** `README.md`: "Current Version" (now 2.0.4) becomes 3.0.0, plus one line: "3.0.0 removes Codex
  support; existing `.codex/` files are left in place." Do not publish.
- [x] **[main]** Packed-tarball smoke (below), then fill in the Completion handoff.

## Verify

- `npm run typecheck`, `npm run build` exit 0; `npm test` 103 / 9; regen `--check` 23/0/0/0;
  `npm pack --dry-run` 28 files; validate-structure, validate-plans, lint-docs-frontmatter exit 0.
- `node -p "require('./package.json').version"` prints 3.0.0.
- **Smoke**: `npm pack` into the scratchpad, install the tarball in a fresh empty directory there, and drive
  the installed `dist/index.js` with a Node `spawn` script (stdin stays open, wait for each prompt's text,
  send one key at a time; dev memory `inquirer-needs-tty`). Runs:
  1. `--ai` on an empty existing directory, type Generic: exactly 4 prompts (directory, name, type,
     description), no AI question, exit 0, 31 files (computed: 30 + one seed doc); no `.codex/`, no `.agents/skills/`.
     Inside it `node .beaver/scripts/validate-structure.mjs` exits 0.
  2. `--ai` again after adding `.codex/hooks.json` with custom text and custom `dev/MEMORY.md`: both
     byte-identical afterwards, exit 0.
  3. Main menu, React + Vite, reach "Choose an AI setup": stdout shows only Not Using and Claude. Pick Claude, testing
     on: exit 0, no `.codex/`, `.claude/agents/test-writer.md` present, validator exits 0.
  4. Main menu, Chrome Extension: same AI choices; pick Not Using: no `AGENTS.md`, `.claude/`, `.beaver/`.
  5. Main menu, Backend API to the AI prompt: same two choices; kill the process there. Fullstack is the same constant.
  State what was not covered (real-terminal rendering). Remove the scratch files by name or leave them.
- **Final repo-wide grep** (tracked files):
  `git grep -lniE "codex|smol-toml|aiToProvider|wantClaude|dualprovider|['\"]BOTH['\"]|\.agents/skills"`
  Only these paths may appear:
  - `.beaver/plans/.archive/**`, `.beaver/plans/remove-codex/**`
  - `.beaver/plans/memory-per-file/**` (done, or archived)
  - `.beaver/plans/backend-fullstack/01-*.md`, `02-*.md`, `03-*.md`, and `00-overview.md` (the one
    "do not reintroduce" non-goal)
  - `.beaver/backlog/0001-*` to `0020-*` and the new entry
  - `test/kit-only-rerun.test.ts` (preservation test)
  - `.beaver/docs/features/{beaver-kit,kit-only,security-hardening}/*.md` (kept-files note, comparison)
  - `README.md` (the 3.0.0 line)
  - `.claude/settings.local.json` if tracked (user's file)
  - `.agents/memory/**` only for an explicitly historical line
  Anything else fails the phase.

## Notes / risks

- **3.0.0 does not authorise a release.** Backend Go and Fullstack menu paths still throw
  "not implemented yet"; do not run `npm publish`.
- `npm version` without `--no-git-tag-version` commits and tags; agents never do that.
- 2.1.0 was never published, so the 3.0.0 notes must also cover plan 0019.

Commit messages (human): `docs(plans): drop Codex from pending backend-fullstack phases` and
`chore!: bump to 3.0.0`.

## Completion handoff

Smoke record (2026-11-29, main session, packed 3.0.0 tarball, scripted keys): --ai 4 prompts, 31 files, validator passed;
rerun kept .codex/hooks.json and dev/MEMORY.md; React + Vite with Claude and testing passed the validator; Chrome
Extension with Not Using emitted no kit; Backend and Fullstack offer Not Using and Claude only (stopped at that prompt).
Not covered: real-terminal rendering, installing and running the scaffolded apps.

All phases done — this plan is ready to close. To finish:
1. Stage the changes (one commit per phase; messages at the end of each phase file).
2. Commit.
3. Run a memory retro (`beaver-memory-retro`) on dev, docs-writer and planner; advisor returns its
   changes and the main session writes them.
4. Archive the plan: `git mv .beaver/plans/remove-codex/ .beaver/plans/.archive/remove-codex/`
5. Commit the archive move, e.g. `chore: archive plan remove-codex`.
6. Resume `plans/backend-fullstack/`. Release stays blocked until its Go and Fullstack paths work.
