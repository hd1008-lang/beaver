---
phase: 02
title: Emit the guard files and add the native rules
status: pending
depends_on: [01]
---

**Owners:** `dev`, **[main]** for regen.

## Goal

The kit ships the guard files (still not registered) and layer 1; the dogfood copies match.

## Steps

- [ ] **[dev]** `src/scaffold/shared/kit-setup.ts`: emit `kb('scripts/command-guard-core.mjs')` (static `readAsset`) after
  `audit-log.mjs`, and `.claude/scripts/command-guard.mjs` (interpolate `{ scriptsDir }`) after agent-guard. Fix the comments
  that call agent-guard the only `.claude/scripts/` file.
- [ ] **[dev]** `kit-assets/.claude/settings.json` deny: keep the 9 `Bash(git ...)`, add 9 identical `PowerShell(git ...)`, add the 13
  `Read(...)` rules of D3. Total 31.
- [ ] **[dev]** Same file, ask: keep the 3 Bash rules, add `PowerShell(curl*)`, `PowerShell(wget*)`, `PowerShell(Invoke-WebRequest*)`,
  `PowerShell(Invoke-RestMethod*)`, `PowerShell(iwr*)`, `PowerShell(irm*)`. Total 9. Touch neither `hooks` nor `sandbox`.
- [ ] **[dev]** Create `test/command-guard-settings.test.ts` (5 `it`s, on the rendered settings): (1) the `Bash(git X*)` set, the
  `PowerShell(git X*)` set and `GUARDED_GIT` are equal, and `checkCommand('git X')` denies each in both dialects;
  (2) `Read(...)` rules equal `SECRET_GLOBS` + `SECRET_HOME_DIRS`; (3) ask list exact; (4) `sandbox` deep-equals a pinned literal;
  (5) `.env.example`, `.env.development`, `.env.test`, `src/credentials.ts` match no Read rule and pass `checkCommand('cat ...')`.
- [ ] **[dev]** `test/kit-only-rerun.test.ts` +1: a rerun overwrites `.claude/settings.json` (custom rule gone) and leaves
  `.claude/settings.local.json` byte-identical.
- [ ] **[dev]** Update snapshots with `npx vitest run test/filemap-snapshots.test.ts -u`; review that the diff is only the 2 new paths/files and the new rules.
- [ ] **[main]** `npx tsx test/helpers/regen-dogfood.ts`; expect 25 rendered, 1 differing, 2 missing.
- [ ] **[main]** Run Verify once more after regen, then stop for the human commit.

## Verify

- typecheck, build exit 0; `npm test` **136 / 12**; regen `--check` **25/0/0/0**; pack **30**; validate-structure passes.
- `.claude/settings.json` has deny 31, ask 9, and unchanged hooks (read it with the Read tool).
- **Human live check (new session; optional, not an agent step):** Claude can Read `.env.example` but not a throwaway `.env` with a
  dummy value; `git status` works in both shells. Record the Claude Code version here.

## Notes / risks

- Golden test: between the asset edits and regen the suite is red (3 tests). Do not stop or commit there.
- From the next session PowerShell `git commit` etc. is denied to every agent and the main session. Intended; no workaround.
- Unverified docs facts: whether `Read(**/x)` covers files outside the project; whether Read deny also blocks
  Edit/Write; which PowerShell aliases are canonicalised (hence explicit `iwr`/`irm`).
- Rollback: revert the commit (human terminal), restart the session.

Commit (human): `feat(kit): deny secret reads and PowerShell git; emit command-guard`
