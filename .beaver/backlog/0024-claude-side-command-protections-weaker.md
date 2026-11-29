---
id: "0024"
title: "Claude-side command protections weaker than the removed Codex guard"
status: resolved
source: plans/.archive/remove-codex/04-version-and-close.md
severity: medium
created: 2026-11-29
---

## Symptom

`kit-assets/.claude/settings.json` lists `sandbox.filesystem.denyRead` and `sandbox.credentials` but never sets `sandbox.enabled`; there is no `Read(...)` deny rule; git-deny and network-ask rules cover `Bash(...)` only, not the PowerShell tool; nothing denies bare `env`/`printenv`; native denials are not in `.agents/audit.log`. No test executes these rules.

## Tried

Nothing; found by reading the settings while planning Codex removal.

## Why parked

Pre-existing, out of scope there, and needs a product decision.

## Suggested direction

Verify against current Claude Code docs whether `denyRead` is inert without `sandbox.enabled` (and on native Windows); then consider `Read(...)` deny rules, PowerShell twins of the Bash rules, and a PreToolUse command guard with its own tests.

## Resolution

Resolved 2026-11-29 by plan 0022 (`plans/.archive/claude-command-guard/`), as accident prevention, not a security boundary.

- **Layer 1, native rules** in `kit-assets/.claude/settings.json`: deny 9 to 31 (9 `Bash(git ...)`, 9 identical `PowerShell(git ...)`, 13 `Read(...)` secret rules); ask 3 to 9 (PowerShell curl, wget, Invoke-WebRequest, Invoke-RestMethod, iwr, irm). Network stays `ask`, native only. `hooks` apart from the new entry and `sandbox` untouched.
- **Layer 2, PreToolUse hook** `command-guard.mjs` (adapter) over `command-guard-core.mjs` (pure tokenising checker, dialects `bash` and `powershell`), registered for `Bash|PowerShell` in exec form (`args` with `${CLAUDE_PROJECT_DIR}`). It catches the spellings native prefixes miss (`git -C p push`, wrappers, chains, nested shells), shell secret reads and environment dumps; denials are written to `.agents/audit.log` with a fixed reason, never the command text.
- **Tests (139 tests / 12 files in total after phase 03):** `test/command-guard-core.test.ts` (13), `test/command-guard.test.ts` (12, spawned adapter), `test/command-guard-settings.test.ts` (8: native lists equal the core lists, ask list exact, sandbox pinned, readable files stay readable, hook entry exact, rendered `.beaver` copy spawned with the registered args), plus golden-dogfood and kit-only-rerun additions. Mutation check on one `GUARDED_GIT` and one `SECRET_GLOBS` entry failed tests as expected.
- **onFailure outcome:** the entry carries `"onFailure": "block"` (per hook entry; docs summary says v2.1.295+, user's version 2.1.316). Verified live: `git -C . tag -l` denied in Bash and PowerShell with the entry in place, and in a freshly started session (2.1.330 desktop app) where `git status` also worked; the canary before onFailure showed `git status`, validate-plans and npm test working in both shells and a denial logged. NOT verified live: a failing hook actually blocking, PowerShell in a freshly started session, a fresh start on 2.1.316 or older, behaviour of older versions that reject unknown hook keys, missing `node` (spawn error), whether a user-typed `!` command triggers the hook.
- **Remaining misses (by design):** `node -e`, python, scripts, npm scripts, git aliases and `-c alias.x=push`, variables (`$g push`), base64 / `-EncodedCommand`, `bash <<EOF`, `find -exec`, `echo .env | xargs cat`, `grep -r KEY .`, brace expansion, `cd ~ && cat .ssh/id_rsa`, `cp .env x && cat x`, `git show HEAD:.env`, `Start-Process`, .NET file APIs, `set`/`export -p`/`declare -p`, MCP or other execution tools. The hook does not check write scope (0014 decision stands).
- **Sandbox answer (partly summarised from docs, not fully verified):** `sandbox.enabled` is off by default and the sandbox is documented for macOS, Linux and WSL2 only, so it is inert on native Windows; `denyRead` does not stop the Read tool (hence the `Read(...)` rules); `sandbox.credentials` affects sandboxed Bash only. The kit's `sandbox` block is unchanged and would apply if a user enables it.
- **Follow-ups filed:** [[0025-existing-kit-hooks-shell-form-claude-project-dir]] (existing hooks use shell form), [[0026-gitignore-misses-env-production-staging]].
