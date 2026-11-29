---
plan: 0022
title: Claude command guard (native rules + PreToolUse hook)
status: in-progress
created: 2026-11-29
commit_boundary: per-phase
---

## Goal

Close backlog/0024: the kit (and this repo, through regen) denies dangerous git, secret-file reads and
environment dumps in both the Bash and PowerShell tools, and tests execute those denials.

Specs: `.beaver/docs/features/security-hardening/security-hardening.spec.en.md`,
`.beaver/docs/features/beaver-kit/beaver-kit.spec.en.md`. Until phase 04 updates them, this plan wins.
Old implementation, for reference only: `git show c547c23^:kit-assets/.codex/scripts/codex-permission-guard.mjs`
and its test (dev can read them; the planner could not, so nothing here was copied from them).

**This is accident prevention, not a security boundary.** Docs and code comments must keep saying so.

## Locked by the user

- Layer 1: native rules in `kit-assets/.claude/settings.json`. Layer 2: hook `command-guard.mjs`.
- Secret list is narrow (below). `.env.example` and `src/credentials.ts` stay readable.
- Network stays `ask`, native only; the hook never looks at network commands.
- `sandbox` block stays byte-identical. Docs say it is inert by default and unavailable on native Windows.
- Hook failure blocks where Claude Code supports `onFailure: "block"`.
- `.claude/settings.local.json` is never edited by an agent. No version bump (3.0.0 unreleased).
- Nobody probes or bypasses live denies to verify. Tests feed payloads to the script; live checks are human.

## Design decisions

### D1. Files
- `kit-assets/scripts/command-guard-core.mjs`: pure, no tokens, no IO. Emitted at `<baseDir>/scripts/`.
- `kit-assets/.claude/scripts/command-guard.mjs`: IO adapter, one token `{{scriptsDir}}`.

Split justified: it mirrors agent-guard; the matrices run in-process (a spawn per row would be slow on
Windows); and the adapter can catch a broken or missing core and block. It is NOT merged into
`agent-guard-core.mjs` (write-scope ACL; the two concerns were deliberately kept apart before).

Core exports: `GUARDED_GIT`, `SECRET_GLOBS`, `SECRET_HOME_DIRS`, and
`checkCommand(command, dialect)` with dialect `'bash' | 'powershell'`, returning
`{ decision: 'allow' | 'deny', rule?, reason? }`. The logic must be driven by those exported lists, so the
sync test compares real data.

### D2. Guarded git (same list as native)
`GUARDED_GIT = ['push','commit','merge','rebase','tag','branch -D','branch -d','reset --hard','clean']`

Match on the resolved subcommand token, exactly, never on raw text.
- Deny also the spellings native prefixes miss: `git -C p push`, `-c k=v`, `--git-dir p`, `--work-tree p`,
  `--namespace n`, `--config-env x` and `--attr-source x` (separate and `=` forms), other leading `-` flags;
  `branch --delete`, clustered `-fd`/`-rd`/`-Dr`, the flag anywhere in the args; `reset X --hard`;
  `git.exe`, quoted or absolute git path.
- Parity, deliberately denied: `git tag -l`, `git clean -n`, `git push --help`, `git merge --abort`. The
  native rule denies the plain form anyway; an exception in the hook would make only the `-C` form work.
- Allow: `git show`, `log --grep=push`, `stash push`, `config alias.x push`, `help push`, `merge-base`,
  `commit-tree`, `branch -a`, `reset --soft`, `pull`, `cherry-pick`, `revert` (not in the native list; parity,
  no new policy). Note: native `Bash(git merge*)` and `Bash(git commit*)` have no space before `*`, so plain `git merge-base` and
  `git commit-tree` are still denied by layer 1. That is existing behaviour and stays.

### D3. Secret reads
Native, 13 rules, and the same data in the core:
`Read(**/.env)`, `Read(**/.env.local)`, `Read(**/.env.*.local)`, `Read(**/.env.production)`,
`Read(**/.env.staging)`, `Read(**/*.pem)`, `Read(**/*.key)`, `Read(~/.ssh/**)`, `Read(~/.aws/**)`,
`Read(**/credentials.json)`, `Read(**/secrets.json)`, `Read(**/secrets.yml)`, `Read(**/secrets.yaml)`.

- `.env.development` and `.env.test` stay **readable**: by Vite/Next convention they hold committed,
  non-secret defaults, agents need them, the real secrets go in `.env.*.local` (covered), and a deny accepts no exception.
- `.env.staging` is **denied**: it names a deployed environment, like `.env.production`; no framework
  treats it as committed defaults, and an agent rarely needs it.
- Hook matches basename case-insensitively, `/` and `\`. Home dirs count only when anchored at home: `~`,
  `$HOME`, `${HOME}`, `$env:USERPROFILE`, `$env:HOME`, `/home/<u>`, `/Users/<u>`, `<drive>:/Users/<u>`, `/c/Users/<u>`, `/root`.
- A word starting `.env` that contains `*`/`?` is denied if the glob matches a secret name (`.env*` yes, `.env.ex*` no).
- Only **reader commands** are checked. Bash: cat, tac, nl, less, more, head, tail, grep, egrep, fgrep, rg,
  sed, awk, strings, bat, od, xxd, hexdump, base64, jq, cut, sort, uniq, diff. PowerShell: those plus Get-Content
  (gc, type, cat), Select-String (sls). Plus input redirect `< secret` on any command.
- First non-option operand of grep/egrep/fgrep/rg/sed/awk/jq/sls is a pattern or script, not a file, unless `-e`/`-f`
  (sls: `-Pattern`) supplied it. Skip values of `-A -B -C -m -e`; a `-f`/`--file=`/`-Path`/`-LiteralPath` value IS a file.
- Deliberately allowed: `cp .env.example .env`, `> .env`, `source .env`, `node --env-file=.env`, `ls -la .env`,
  `test -f .env`, `rm .env`. They do not print the file.

### D4. Environment dumps
Bash: `env` with no command after options/assignments (`env -0`, `env A=1`), `printenv` with no name. `env | grep X` is a dump.
`env A=1 npm test` and `printenv PATH` are allowed. PowerShell: Get-ChildItem/gci/ls/dir/Get-Item/gi on
`env:`, `env:\`, `env:/` or an `env:` path with a wildcard (positional, `-Path`, `-LiteralPath`);
`[Environment]` or `[System.Environment]` `::GetEnvironmentVariables` outside quotes. `$env:PATH` and `gci env:PATH` are allowed.

### D5. Parsing: tokenise, never regex over raw text
Split into simple commands, then look only at command words and their operands:
- Separators: `&& || ; | |& & newline ( )`; `&` inside `2>&1`, `&>`, `>&` is not one. `{ }` split in PowerShell;
  in bash only as whole words. `#` at a word start comments to end of line.
- Bash: `'..'`, `".."`, `$'..'`, backslash, line continuation. `$(..)`, backticks and `<(..)` are scanned
  recursively, also inside double quotes (the shell really runs them), never inside single quotes.
- PowerShell: `'..'` with `''`, `".."`, backtick escape and continuation, `$(..)` recursion, `@'..'@` and `@".."@`
  here-strings as data (only `$(..)` in the double form is scanned), call operators `&` and `.`.
- Bash heredoc bodies are data. Unquoted delimiter: scan only `$(..)`/backticks in the body.
- Before the command word strip: assignments (`A=1 git push`; `$x =` in PowerShell), redirects, keywords (`if then else elif do while until ! {`).
- Wrappers, each with a small table of value-taking options: timeout (one positional), time, nice, nohup,
  stdbuf, command (but `command -v/-V` is informational: allow), builtin, exec, xargs, sudo, env, winpty.
- Recurse into the string of `bash|sh|zsh -c` (also `-lc`), `pwsh|powershell -Command|-c`, `cmd /c`, `eval`,
  `Invoke-Expression`/`iex`; dialect follows the target shell. Depth limit 8; beyond it, deny.
- Command word: basename, lower-cased, `.exe` stripped. Git subcommand: case-sensitive. Scanning is single-pass per level.

Because quoted text is an operand, `echo "git push"`, `rg "git push" src`, a commit-message string and heredoc text are allowed.

**Known misses (write them in the spec):** `node -e`, python, scripts, npm scripts, git aliases and
`-c alias.x=push`, variables (`$g push`), base64 / `-EncodedCommand`, `bash <<EOF`, `find -exec`, `echo .env | xargs cat`,
`grep -r KEY .`, brace expansion, `cd ~ && cat .ssh/id_rsa`, `cp .env x && cat x`, `git show HEAD:.env`, `Start-Process`,
.NET file APIs, `set`/`export -p`/`declare -p`, MCP or other execution tools.

### D6. Adapter behaviour
| Case | Result |
|---|---|
| `tool_name` not Bash/PowerShell | exit 0, silent |
| allow | exit 0, silent, no log |
| deny | audit line, then the agent-guard JSON shape (`permissionDecision: "deny"`), exit 0 |
| malformed/empty stdin, non-string command | stderr message, **exit 2** (blocks on every version) |
| core missing or throws | dynamic import inside try: stderr, **exit 2** |
| audit-log missing or fails | still denies, no log |

Reasons are fixed text (`git push is human-only`), never the command text: it may carry secrets, and newlines
would break the log format. The message names the rule and tells the agent to hand over to the human, not to retry.
`audit-log.mjs` writes relative to cwd and a session's shell may have moved, so the adapter calls `process.chdir` to the project
root resolved from `import.meta.url` (`../..`) before logging. `agentType` is `payload.agent_type` (absent in the main session: "unknown").

### D7. Hook registration (phase 03)
```json
{
  "matcher": "Bash|PowerShell",
  "hooks": [
    { "type": "command", "command": "node", "args": ["${CLAUDE_PROJECT_DIR}/.claude/scripts/command-guard.mjs"], "timeout": 10, "onFailure": "block" }
  ]
}
```
**Exec form is required.** In shell form without Git Bash (S), PowerShell reads `$CLAUDE_PROJECT_DIR` as an undefined
PowerShell variable, node gets `/.claude/...`, exits 1, and with `onFailure: "block"` that would block every shell call.
The same defect probably makes the **existing** agent-guard hook fail open there. Not fixed here: backlog 0025 (below).

| Situation | Result |
|---|---|
| Claude Code with `onFailure` (docs: v2.1.295+) | crash, timeout, invalid JSON, missing adapter block. Missing `node` (spawn error): expected, **unverified** |
| older, knows `args` | internal errors still block (exit 2); missing node/adapter and timeouts fail open |
| older, ignores `args` | bare `node` gets the JSON on stdin, SyntaxError, exit 1: fails open, native rules remain |
| older, rejects unknown hook keys | might discard the whole settings file, hence layer 1 too: **unverified**; phase 03 gate |

### D8. Recovery when the hook blocks every shell call (human)
1. Work in a terminal **outside** Claude Code; hooks do not apply there. Read/Edit/Write in Claude still work.
2. Emergency stop: the user sets `"disableAllHooks": true` in their own `.claude/settings.local.json` (an agent does not;
   this also disables agent-guard), restarts the session, and removes it afterwards.
3. Repo fix: `git restore --source=<last good commit> -- .claude/settings.json kit-assets/.claude/settings.json`, restart.
4. Scaffolded project: delete the `Bash|PowerShell` entry from `.claude/settings.json` or rerun `beaver --ai`.

### D9. Performance
One node start per shell call (estimate 40-120 ms, unmeasured), no dependencies, one file read for the core. Phase 01 measures and records it.

## What stops working here

After 02 + a new session: Read of listed secrets; PowerShell `git commit|push|merge|rebase|tag|clean...` for **all**
agents and the main session (today only Bash is denied); curl/Invoke-RestMethod in PowerShell prompt.
After 03: the `-C`/wrapped/chained forms, shell secret reads, env dumps. Humans commit, as already required.
Still working: `git show/log/diff/status`, npm, tsx regen, vitest, node scripts (docs-writer needs `git show`).
Reruns of `beaver --ai` overwrite `.claude/settings.json`; a user's custom rules in it are lost. Existing behaviour, now
tested and documented; personal rules belong in `settings.local.json`, which the kit never writes.

## Kit enumeration points

| Place | Change |
|---|---|
| `src/scaffold/shared/kit-setup.ts` | 2 FileMap entries + comments that name only agent-guard |
| `test/helpers/prepare-guard-dir.ts`, `run-hook.ts` | core + adapter paths; raw stdin + stderr |
| `test/__snapshots__/filemap-snapshots.test.ts.snap` | 2 structure + 1 content snapshots |
| `test/golden-dogfood.test.ts`, `beaver-params.ts` | code unchanged (prefix-driven); +2 generated tests |
| `kit-assets/{AGENTS,CLAUDE}.md`, `scripts/audit-log.mjs` | prose / header comment; phase 03 |
| beaver-kit tables + Related Files, security-hardening | phase 04 |
| `validate-structure.mjs`, `package.json` files, `ci.yml`, tsup, parse-emitted, `src/scaffold/kit-only` | no change (verified by reading, or directory-driven) |
| `README.md` | no file count exists; a short note only, phase 04 |

## Expected numbers (computed; a mismatch means stop and explain)

| After | tests / files | dogfood rendered/differing/missing/orphaned | pack |
|---|---|---|---|
| baseline | 103 / 9 | 23/0/0/0 | 28 |
| 01 | 128 / 11 | 23/0/0/0 | 30 |
| 02 | 136 / 12 | 25/0/0/0 | 30 |
| 03 | 139 / 12 | 25/0/0/0 | 30 |
| 04 | 139 / 12 | 25/0/0/0 | 30 |

01: +13 core, +12 adapter. 02: +2 golden, +5 settings, +1 rerun. 03: +3 settings. Matrices loop inside one `it` and
collect mismatches, so adding rows never changes counts. Kit-only Generic output: 31 to 33 files. Settings: deny 9 to 31, ask 3 to 9.
Every phase: `npm run typecheck`, `npm run build`, `npm test`, regen `--check`, `.beaver/scripts/validate-structure.mjs`,
`validate-plans.mjs`, `lint-docs-frontmatter.mjs` exit 0.

## Ownership

`dev`: `src/`, `test/`, `kit-assets/`, plans, backlog. `docs-writer`: `.beaver/docs/`. Main session: regen (writes
`.claude/`, `.beaver/scripts/`, root md), README, advisor memory, docs-writer's checkboxes, doc fetches. Human: live checks, commits.
A guard denial: stop and report.

## Rollback

`git revert` in order 04, 03, 02, 01 (human). 03 alone can be reverted: native rules stay. 02 without 03 cannot.

## Non-goals

Network logic in the hook; enabling the sandbox or changing its 8 broad globs; repairing existing hooks; new git policy; CI
paths (backlog/0023); preserving custom settings on rerun; any release.

## First-touch dev task (phase 04): backlog 0025 (or next free id)

Title "Existing kit hooks use shell-form $CLAUDE_PROJECT_DIR", status open, severity medium, source
`plans/claude-command-guard/03-hook-activation.md`. Body:

> **Symptom** - `kit-assets/.claude/settings.json` runs agent-guard and the docs reminder in shell form with
> `"$CLAUDE_PROJECT_DIR/..."`. Per a docs summary (unverified), on Windows without Git Bash hooks run in PowerShell, where that variable is
> empty: node cannot find the script, exits 1, and the write-scope guard fails open silently. The reminder also needs `bash`.
> **Tried** - Nothing; found by reading while planning command-guard, which uses exec form.
> **Why parked** - Out of scope; changing it alters the write guard's failure behaviour.
> **Suggested direction** - Reproduce on Windows without Git Bash (human), then move agent-guard to exec form; decide
> `onFailure`; resolve its audit path from the script location as command-guard does.

## Ordered phases

| # | Phase | Status | Steps | Updated |
|---|---|---|---|---|
| 01 | guard-core-and-tests | done | 7/7 | 2026-11-29 |
| 02 | emit-and-native-rules | pending | 0/8 | 2026-11-29 |
| 03 | hook-activation | pending | 0/10 | 2026-11-29 |
| 04 | docs-and-close | pending | 0/9 | 2026-11-29 |
