---
phase: 03
title: Register the hook, fail-open first, then onFailure block
status: pending
depends_on: [01, 02]
---

**Owners:** `dev`, **[main]**, **[human]**. Commit phases 01-02 first, so there is a known good commit to restore.

## Goal

The hook runs for Bash and PowerShell here and in the kit, and its failure blocks without having locked anyone out on the way.

## Steps

- [ ] **[main]** Gate A, read code.claude.com/docs/en/hooks and /settings (web-fetch) and record quotes in Notes: exec form (`args`) exists and
  substitutes `${CLAUDE_PROJECT_DIR}` in `args`; spelling, level (per hook entry?) and minimum version of `onFailure`; whether it covers spawn
  errors; whether unknown hook keys invalidate a settings file on older versions; hooks vs deny-rule order.
- [ ] **[main]** Ask the user for the output of `claude --version` and record it. Decide with the table below; ask the user if it says stop.
- [ ] **[dev]** Add the D7 entry to `kit-assets/.claude/settings.json` as the second `PreToolUse` item, **without** `onFailure`.
- [ ] **[dev]** Text: `kit-assets/CLAUDE.md` bullet for `command-guard.mjs`; one sentence in `kit-assets/AGENTS.md` Provider Adapters (hook + `command-guard-core.mjs`,
  accident prevention); `kit-assets/scripts/audit-log.mjs` header: two guards log; purely native denials do not.
- [ ] **[dev]** `test/command-guard-settings.test.ts` +3: the new PreToolUse entry is exact (matcher, command, args, timeout, and `onFailure` once
  added); the two pre-existing hook entries are unchanged; a `baseDir: '.beaver'` render written to a temp dir, spawned with the registered `args`
  (placeholder replaced by the temp root), denies a git payload and exits 0 silently on a benign one. Update snapshots.
- [ ] **[main]** Before regen, run every shell-dependent check. Then regen: expect 25 rendered, 4 differing
  (settings, `AGENTS.md`, `CLAUDE.md`, `.beaver/scripts/audit-log.mjs`). Run the suite.
- [ ] **[human]** New session, canary without blocking: `git status`, `npm test`, `node .beaver/scripts/validate-plans.mjs` work in Bash and PowerShell
  with no hook error; one harmless denied call (`git -C . tag -l`) is denied and logged in `.agents/audit.log`. Stop here if not.
- [ ] **[dev]** Only after the canary passes: add `"onFailure": "block"` to the entry, update the exact-entry test and snapshot.
- [ ] **[main]** Regen again (1 differing), then the full suite.
- [ ] **[human]** New session: `git status` works in both shells. If everything is blocked, use Recovery below. Record the result.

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
- Gate A record: (fill in)  Canary record: (fill in)

Commit (human): `feat(kit): activate command-guard PreToolUse hook`
