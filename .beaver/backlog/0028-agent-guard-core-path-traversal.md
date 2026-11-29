---
id: "0028"
title: "agent-guard-core compares writeScope with startsWith on an un-normalized path (.. escapes scope)"
status: resolved
source: plans/backend-fullstack/06-backend-kit-adapter.md
severity: high
created: 2026-11-29
---

## Symptom

`checkWritePermission` in `kit-assets/scripts/agent-guard-core.mjs` (emitted as `.beaver/scripts/agent-guard-core.mjs` in every generated project, and this repo's own copy) turns the path into a project-relative string and then tests `rel.startsWith(prefix)` with no `..` normalization. A path that starts inside a permitted prefix but climbs out of it is allowed. Verified 2026-11-29 ONLY by importing the emitted `checkWritePermission` (Node backend kit, dev scope `src/ test/ ... .beaver/plans/ ...`) in a throwaway script and calling it; no real Write/Edit was attempted with such paths. Results (agent, path, cwd `C:/proj`):

- `dev`, `src/../.claude/settings.json` -> allow (real target is denied when written directly)
- `dev`, `src/../.env` -> allow
- `dev`, `.beaver/plans/../scripts/audit-log.mjs` -> allow
- `dev`, `C:/proj/src/../.claude/settings.json` (absolute under cwd, forward slashes) -> allow
- Memory branch (`.agents/memory/<agent>/` is always allowed first): `advisor` (read-only), `.agents/memory/advisor/../../../.claude/settings.json` -> allow; `dev`, `.agents/memory/dev/../../../.env` -> allow.

Direct `.claude/settings.json` and `.env` are denied, so the bypass is purely the `..` segment. The Windows backslash form (`C:\proj\src\..\.claude\settings.json`, cwd `C:\proj`) was not probed in the original report; at fix time the core converts `\` to `/` first, so it behaves like the forward-slash row, and a test row covers it.

## Tried

Nothing beyond the probe above. Not verified whether Claude Code normalizes `file_path` before invoking the PreToolUse hook; if it does, the hook never sees `..` and the exposure shrinks to other callers (direct use of the core; the Codex adapter was removed in 3.0.0), but the core should not rely on that.

## Why parked

Pre-existing bug in `kit-assets/` (shared by every project type and beaver's own dogfood), outside phase 06 scope; fixing changes the emitted guard for all projects and the dogfood copy.

## Suggested direction

Normalize before comparing: convert `\` to `/`, `path.posix.normalize`, strip a leading `./`, and deny (not pass) when the result escapes the project root or still contains `..`. Apply the same normalized value to the memory-prefix branch. Add tests to `test/agent-guard-core.test.ts` for the cases above, including read-only agents. Consider exact matching for scope entries that are files (`package.json`, `README.md`, `Dockerfile`, ...) so `package.json.bak` and `README.mdx` are no longer covered by prefix; directory entries keep prefix matching.

## Resolution

Resolved 2026-11-29. `checkWritePermission` in `kit-assets/scripts/agent-guard-core.mjs` now resolves the path once, before both the memory branch and the scope branch.

- **Change:** new pure helpers `parsePath` and `toProjectRelative` (`path.posix` only, no fs). Backslashes become `/`, then `.`, `..` and duplicate slashes are resolved in the path and in `cwd`; the result is made project-relative with the old rules (POSIX compare case-sensitive, drive-letter compare case-insensitive). Judged on the resolved path: `src/a/../b.ts` and `docs/../src/x.ts` (dev) allow; `src/../.env`, `src/../.claude/settings.json`, `plans/../scripts/x.mjs` and the advisor memory climb deny.
- **Deny for every known agent:** a path outside the root (leading `..`, an absolute path not under cwd or with an empty cwd as before), a drive-relative path (`C:src/app.ts`), a UNC or `\\?\` path, and NTFS forms: a segment (other than the drive) containing `:` (alternate data stream) or ending in a dot or space (Windows strips them, so `src/.. /x` or `src/..../x` would reach another directory). This is one check, run on the RAW file-path segments after backslash conversion and drive removal but before `posix.normalize`, so a bad segment cannot be cancelled by a following `..` (`src/.. /../.claude/settings.json`, `src/a:b/../x.ts`); segments exactly `.`, `..` or empty are fine, and `cwd` is not checked (an absolute path under a cwd whose own directories contain such a segment is denied, accepted). Measured read-only on this machine: Node's fs did not resolve `.. ` as `..` (ENOENT), so this part is defence in depth. 8.3 short names and case variants are not resolved either, but cannot enter a scope because scopes are allowlists. `..foo/`, `src/..foo.ts`, `src/a..b.ts` and dotfiles stay ordinary names. New deny reason ("may not write outside the project root or through an unsupported path form") keeps the original path. `pass` results, read-only wording and scope-miss wording are unchanged. `WRITE_SCOPES`, file-entry prefix matching and the adapter are untouched.
- **Tests:** `test/agent-guard-core.test.ts` went from 14 to 97 tests (table rows for dev, docs-writer, planner, advisor, scout; test-writer is not in the registry, so it passes like any unknown agent). Mutation check: replacing the normalization line with the raw path made 36 rows fail; restored. Second mutation: moving the NTFS check back after normalize made 7 rows fail; restored. The regenerated dogfood adapter was spawned in a temp tree with fake payloads: `src/../.claude/settings.json` denied, `src/a/../b.ts` and `src/x.ts` allowed. No real Write/Edit with a traversal path was attempted. The `filemap-snapshots` and `backend-kit` snapshots changed only in the guard-core text.
- **Limits left:** on Linux/macOS, file names containing `:` or ending in a dot or space are now denied too, although those systems allow them (the NTFS check is not OS-specific); symlinks and junctions are not resolved (string logic only); file entries (`package.json`, `README.md`, ...) still match by prefix, so `package.json.bak` is covered (a test row pins it); Bash writes are not covered (0014 decision stands); NOT verified whether Claude Code normalizes `file_path` before the hook, so the real-world exposure was never measured; already-scaffolded projects keep the old guard until `beaver --ai` is run again or `.beaver/scripts/agent-guard-core.mjs` is copied by hand.
