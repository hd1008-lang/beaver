---
phase: 06
title: Final repo-wide verification
status: done
depends_on: [01, 02, 03, 04, 05]
---

## Goal

Prove that only allowlisted history still contains the word and that the shipped package works.

**Owner:** dev runs commands; a failure is fixed by the owner of that file. The TTY smoke is a human's.
**Files:** this plan's tracker only, unless a check fails.

## Allowlist

1. `.beaver/plans/.archive/**`
2. resolved backlog: 0001-0008, 0011-0020
3. done phases: backend-fullstack 01, 02, 03
4. this plan's directory
5. the literal slugs `neutral-canonical-harness`, `codex-harness-port`, `harness-backlog-park-rule`,
   `harness-product-description`, `harness-write-scope-params`, `rename-harness-to-beaver-kit`
   wherever a live file cites them

Nothing else. `package-lock.json` has no hits. Ignored files (`.claude/settings.local.json`,
`.agents/audit.log`, `dist/`) are not searched.

## Steps

- [x] Run the content grep (PowerShell). `--untracked` also covers new, non-ignored files. Expect NO output:

```powershell
git grep -niI --untracked harness -- . `
  ':(exclude).beaver/plans/.archive' `
  ':(exclude).beaver/plans/rename-harness-to-beaver-kit' `
  ':(exclude).beaver/plans/backend-fullstack/0[123]-*' `
  ':(exclude).beaver/backlog/000[1-8]-*' `
  ':(exclude).beaver/backlog/001[1-9]-*' `
  ':(exclude).beaver/backlog/0020-*' |
  ForEach-Object { $_ -replace 'neutral-canonical-harness|codex-harness-port|harness-backlog-park-rule|harness-product-description|harness-write-scope-params|rename-harness-to-beaver-kit','' } |
  Select-String harness
```

- [x] Run the file-name check (tracked and untracked). Expect NO output:

```powershell
git ls-files --cached --others --exclude-standard | Where-Object { Test-Path -LiteralPath $_ } |
  Select-String harness | Where-Object { $_ -notmatch 'plans/\.archive/|plans/rename-harness-to-beaver-kit/|backend-fullstack/01-|backlog/(000[1-8]|001[1-9]|0020)-' }
```

- [x] Run the code gate listed in Verify.
- [x] Run the docs/plans gate listed in Verify.
- [x] Human: install the packed tarball in a temp directory and run the TTY smoke listed in Verify.
- [x] Set every phase row, this file and the overview frontmatter to `done` only after everything passes.

## Verify

Code gate, from repo root:

- `npm run typecheck` -> exit 0
- `npx vitest run` -> 124 passed, 9 files (without `-u`)
- `npx tsx test/helpers/regen-dogfood.ts --check` -> 0 / 0 / 0
- `npm run build` -> exit 0
- `npm pack --dry-run` -> `kit-assets/` present, `harness-assets/` absent, file count equal to Gate 0
- `node dist/index.js --help` and `--version` -> exit 0, Beaver Kit wording

Docs/plans gate, from repo root:

- `node .beaver/scripts/build-docs-index.mjs` -> changes nothing except possibly the Generated date
- `node .beaver/scripts/lint-docs-frontmatter.mjs` -> passed
- `node .beaver/scripts/validate-plans.mjs` -> exit 0; warnings no worse than Gate 0, plus "all phases done" for this plan
- `node .beaver/scripts/validate-structure.mjs` -> exit 0

Packed smoke (human, real terminal, PowerShell):

```powershell
$t = Join-Path $env:TEMP "beaver-kit-smoke"; New-Item -ItemType Directory $t
npm pack --pack-destination $t          # run in the repo root
Set-Location $t; npm init -y; npm install (Get-Item .\beaver-build-*.tgz).FullName
node node_modules\beaver-build\dist\index.js --ai   # Generic, Both; target "."
```

Expect the kit files and no asset-lookup error. This is what catches a missing `files` entry: running
from the repo would still find `kit-assets/` on disk.

## Notes / risks

- Smoke record (2026-11-29): the user reported the `--ai` menu works in a real terminal, but left no kit files
  in the smoke directory. The main session then drove the installed tarball with scripted stdin (Generic, Both,
  "."): exit 0, "Beaver Kit applied", 43 files, no old name, no asset-lookup error.
- Plan 0020 finishing unblocks memory-per-file, then backend-fullstack 04-10 (their existing order).
- Rollback: revert the phase commits newest first. 02 cannot be reverted while 03-05 stay, because docs and memories would point at missing paths.

## Completion handoff

All phases done — this plan is ready to close. To finish (human):

1. Stage and commit any phase not yet committed, one commit per phase (messages are in each phase file).
2. Decide on the version bump (recommendation: patch 2.0.5; see `00-overview.md`).
3. Archive: `git mv .beaver/plans/rename-harness-to-beaver-kit .beaver/plans/.archive/rename-harness-to-beaver-kit`
4. Commit the move: `chore: archive plan rename-harness-to-beaver-kit`.
5. Run a memory retro (`beaver-memory-retro`) on dev and planner memory.
