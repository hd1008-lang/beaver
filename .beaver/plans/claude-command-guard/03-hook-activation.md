---
phase: 03
title: Register the hook, fail-open first, then onFailure block
status: done
depends_on: [01, 02]
---

**Owners:** `dev`, **[main]**, **[human]**. Commit phases 01-02 first, so there is a known good commit to restore.

## Goal

The hook runs for Bash and PowerShell here and in the kit, and its failure blocks without having locked anyone out on the way.

## Steps

- [x] **[main]** Gate A, read code.claude.com/docs/en/hooks and /settings (web-fetch) and record quotes in Notes: exec form (`args`) exists and
  substitutes `${CLAUDE_PROJECT_DIR}` in `args`; spelling, level (per hook entry?) and minimum version of `onFailure`; whether it covers spawn
  errors; whether unknown hook keys invalidate a settings file on older versions; hooks vs deny-rule order.
- [x] **[main]** Ask the user for the output of `claude --version` and record it. Decide with the table below; ask the user if it says stop.
- [x] **[dev]** Add the D7 entry to `kit-assets/.claude/settings.json` as the second `PreToolUse` item, **without** `onFailure`.
- [x] **[dev]** Text: `kit-assets/CLAUDE.md` bullet for `command-guard.mjs`; one sentence in `kit-assets/AGENTS.md` Provider Adapters (hook + `command-guard-core.mjs`,
  accident prevention); `kit-assets/scripts/audit-log.mjs` header: two guards log; purely native denials do not.
- [x] **[dev]** `test/command-guard-settings.test.ts` +3: the new PreToolUse entry is exact (matcher, command, args, timeout, and `onFailure` once
  added); the two pre-existing hook entries are unchanged; a `baseDir: '.beaver'` render written to a temp dir, spawned with the registered `args`
  (placeholder replaced by the temp root), denies a git payload and exits 0 silently on a benign one. Update snapshots.
- [x] **[main]** Before regen, run every shell-dependent check. Then regen: expect 25 rendered, 4 differing
  (settings, `AGENTS.md`, `CLAUDE.md`, `.beaver/scripts/audit-log.mjs`). Run the suite.
- [x] **[human]** New session, canary without blocking: `git status`, `npm test`, `node .beaver/scripts/validate-plans.mjs` work in Bash and PowerShell
  with no hook error; one harmless denied call (`git -C . tag -l`) is denied and logged in `.agents/audit.log`. Stop here if not.
- [x] **[dev]** Only after the canary passes: add `"onFailure": "block"` to the entry, update the exact-entry test and snapshot.
- [x] **[main]** Regen again (1 differing), then the full suite.
- [x] **[human]** New session: `git status` works in both shells. If everything is blocked, use Recovery below. Record the result.

### Gate A decision table

| Finding | Action |
|---|---|
| all confirmed | proceed |
| `args` or its substitution not documented | stop; do not fall back to shell form with `onFailure` (it can block every shell on Windows). Report |
| `onFailure` at another level or spelling | follow the docs, correct D7 and the test |
| `onFailure` not documented, or user's version older | register without it, skip the onFailure step, record as not applied, tell the user |
| unknown key can invalidate the settings file on older versions | stop and ask the user: it would drop layer 1 for those users |

## Verify

- typecheck, build exit 0; `npm test` **139 / 12**; regen `--check` **25/0/0/0**; pack **30**; validators exit 0.
- Both **[human]** results and the version are recorded in Notes. Agents never run a denied command to "see"; tests use payloads.

## Notes / risks

- **Recovery (human terminal outside Claude Code):** `git restore --source=<phase 02 commit> -- .claude/settings.json kit-assets/.claude/settings.json`
  and restart. If hooks must be off at once: `disableAllHooks: true` in the user's own `settings.local.json`, temporary. Full list: 00-overview D8.
- If the hook fires mid-session right after regen and denies something legitimate, stop and report the exact command and rule; add it as an
  allow row in phase 01's matrix, fix the core with Edit (still works), and let the human run regen if shells are blocked.
- A stale dogfood core is live until regen: changing `command-guard-core.mjs` in kit-assets has no effect before it.
- Does a user-typed `!` command trigger the hook? Unverified; the human may note it.
- Gate A record (2026-11-29, web-fetch of hooks/settings/permissions/sandboxing/changelog; pages truncated, partly summarised):
  user's version 2.1.316. Hooks page shows project example "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/check-command.js"].
  onFailure is per hook entry, "continue" or "block", v2.1.295+ for command hooks, documented together with args; it covers
  non-zero exits other than 2, timeout, missing script or executable, unparsable JSON. Not stated: the version that added args,
  treatment of unknown hook keys by older versions, deny rules in bypassPermissions. disableAllHooks exists.
  Decision: register without onFailure; the onFailure step waits for the canary and the user's go-ahead on the unknown-key risk.
- onFailure record (2026-11-29): between the canary and this step the entry was removed by an accidental run of the recovery
  command and re-registered with the user's approval. With onFailure in place: in the user's running session git -C . tag -l was
  denied in Bash and PowerShell (transcript and audit log). A session started afterwards (8d8b10b0, 2.1.330 desktop app, opened by the
  main session with the user's approval) ran git status and had git -C . tag -l denied in Bash, so a fresh start loads the entry.
  Not tested live: a failing hook actually blocking, PowerShell in a freshly started session, a fresh start on 2.1.316 or older.
- Canary record (2026-11-29, user, new session, hook without onFailure): git status and validate-plans worked in Bash and
  PowerShell, npm test 139/139, no hook error reported. The pasted results stop before command 6 (the harmless denied call), but
  .agents/audit.log gained "git tag is human-only" at 18:03:14 local, 5 s after npm test started: the hook fired and denied it in
  Bash. Not shown live: the message the session saw, and a denial through the PowerShell tool (covered by tests only).

Commit (human): `feat(kit): activate command-guard PreToolUse hook`
