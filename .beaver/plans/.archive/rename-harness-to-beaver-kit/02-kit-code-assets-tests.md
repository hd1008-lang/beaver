---
phase: 02
title: Rename the kit sense in code, assets, packaging, tests and dogfood (atomic)
status: done
depends_on: [01]
---

## Goal

All kit-sense names, paths and UI text are renamed and the built, packed CLI still finds its assets.
Everything here lands in ONE commit, separate from 01; intermediate states are broken by design.
Start only after 01 is committed.

**Owner:** main session (moves, `.gitattributes`, SKILL.md), then dev (the rest).
**Files:** `kit-assets/`, `src/`, `test/`, `package.json`, `.gitattributes`,
`.claude/skills/beaver-conventions/SKILL.md`, regen output.

## Main session actions (before the steps)

1. In `.gitattributes` change `harness-assets/**` to `kit-assets/** text eol=lf` and the comment
   "rendered harness" to "rendered kit". Do this BEFORE the move so the LF rule covers the new path.
2. Moves (any shell, repo root):

```
git mv harness-assets kit-assets
git mv src/scaffold/shared/harness-setup.ts src/scaffold/shared/kit-setup.ts
git mv src/scaffold/react-vite/templates/harness-setup.ts src/scaffold/react-vite/templates/kit-setup.ts
git mv src/scaffold/chrome-extension/templates/harness-setup.ts src/scaffold/chrome-extension/templates/kit-setup.ts
git mv src/options/harness-only src/options/kit-only
git mv src/scaffold/harness-only src/scaffold/kit-only
```

3. `.claude/skills/beaver-conventions/SKILL.md` lines 20, 21, 27, 33: "harness-setup templates" ->
   "kit-setup templates"; "Shared Claude-harness pieces" -> "Shared kit pieces"; "affects the Claude
   harness" -> "affects the kit"; identifiers and paths per the mapping. It is in the regen set but
   hand-owned: `beaver-params.ts` reads it as input, so regen never rewrites its content, and dev
   cannot write `.claude/`. `.agents/skills/` holds only stale links, so there is no Codex copy to edit.

## Steps

- [x] Confirm the moves are done and `.gitattributes` already names `kit-assets/**`.
- [x] `src/scaffold/shared/assets.ts`: literal `'kit-assets'` in the walk-up (line ~22), error message and doc comments.
- [x] `package.json` `files`: `"harness-assets"` -> `"kit-assets"`. Do not touch `version`.
- [x] `src/scaffold/shared/kit-setup.ts`: `KitParams`, `buildKitFileMap`, dev writeScope `'kit-assets/'`, comments.
- [x] Remaining `src/scaffold/**`: imports, `getKitFileMap` and variants (including `fsd-layout.ts`, `bpr-layout.ts`, chrome `layout.ts`), `scaffoldKitOnly`, spinner text, "beaver-kit spec" comments.
- [x] `src/types/index.ts`, `src/constants/index.ts`, `src/index.ts`, `src/options/index.ts`, `src/options/kit-only/**`: identifiers, `'KIT_ONLY'`, imports and UI text per the mapping.
- [x] `test/**`: imports and names; `test/interpolate.test.ts` regex -> `/kit-assets$/`; comments in `agent-guard-core`, `audit-log`, `golden-dogfood` tests and helpers `prepare-guard-dir.ts`, `regen-dogfood.ts`.
- [x] `test/helpers/beaver-params.ts`: `KitParams`, comments, `reminderTrigger: 'scaffold|template|menu|cart|kit-setup|kit-assets|kit-only|beaver[- ]kit'`. Keep `plans/neutral-canonical-harness` in its comment.
- [x] `test/helpers/beaver-sections.md:3`: "the same Beaver Kit it scaffolds (see `.beaver/docs/features/beaver-kit/beaver-kit.spec.en.md`): root `AGENTS.md` and the provider adapters are regenerated from `kit-assets/` via ...".
- [x] `npm run typecheck`, then `npx tsx test/helpers/regen-dogfood.ts`, then `npx vitest run -u`; review all diffs per Verify. Never hand-edit a rendered copy.

## Verify

From repo root (PowerShell):

- `npm run typecheck` -> exit 0. `npm test` -> 124 passed, 9 files.
- `npx tsx test/helpers/regen-dogfood.ts --check` -> 0 differing / 0 missing / 0 orphaned.
- `git diff -U0 -- test/__snapshots__/filemap-snapshots.test.ts.snap` -> 13 lines replaced: four skill lines in each of the two skill twins, two writeScope entries, the trigger, the `dev.toml` description, the AGENTS.md intro. Anything else is a bug.
- `git diff --name-only -- AGENTS.md .beaver/scripts .claude .codex` -> `AGENTS.md`, `agent-guard-core.mjs`, `docs-first-reminder.sh`, `validate-structure.mjs`, `.claude/skills/beaver-conventions/SKILL.md`, `.codex/agents/dev.toml` only.
- `git diff -M --summary HEAD -- kit-assets harness-assets` -> all renames at 100%.
- `git ls-files --eol kit-assets` -> no `w/crlf`.
- `npm run build` -> exit 0; `Select-String -Path dist/index.js -Pattern 'harness'` -> only the archive slug `neutral-canonical-harness`, if anything.
- `npm pack --dry-run` -> `kit-assets/` files listed (including dot-directories), no `harness-assets/`, total file count equal to Gate 0.
- `node dist/index.js --help` -> shows "Apply Beaver Kit to an existing project"; `node dist/index.js --version` -> 2.0.4.
- **Human smoke in a real terminal** (`--help` does not read assets, and inquirer needs a TTY): in an empty temp directory run `node C:\Users\Admin\Desktop\code\2026\cli\dist\index.js --ai`, pick Generic and Both. Expect "Beaver Kit applied", `AGENTS.md`, `.claude/`, `.codex/`, `.beaver/` present, and no "Could not locate kit-assets/".
- `git grep -niI harness -- src test kit-assets package.json .gitattributes .claude/skills .claude/agents .codex AGENTS.md` -> only `plans/neutral-canonical-harness` path mentions.

## Notes / risks

- **Guard sequencing:** until regen, the live guard still lists `harness-assets/`, so dev is denied on `kit-assets/`. No asset content needs editing here (phase 01 did both lines); if one does, run regen first.
- On Windows `git mv` may fail with "Permission denied" while an editor/watcher holds the directory; close it and retry.
- AGENTS.md names the new spec path before phase 03 moves the file. Do phase 03 straight after.
- Rollback before commit (human): `git restore --staged --worktree .`, then use `git status` to find and remove untracked leftovers by hand. After commit: `git revert <hash>`.
- Suggested commit: `refactor: rename harness to Beaver Kit (code, assets, tests, dogfood)`.

## Result (2026-11-29)

All automated Verify items passed (typecheck, 124 tests/9 files, regen --check clean, snapshot 13/13 lines, 100% renames, no crlf, build, pack 37 files, `--help`/`--version`, harness grep). **Human smoke test is still pending** (needs a real TTY).
