---
title: Security Hardening — Feature Spec
feature: security-hardening
flow: templates
layer: scaffold
status: active
lang: en
related: [features/beaver-kit/beaver-kit.spec.en.md]
keywords: [securityhardening, denyread, credentialspatterns, networkegress, auditlog, gitignore, envfiles, knownlimits, commandguard, checkcommand, guardedgit, onfailure]
updated: 2026-12-01
---

# Security Hardening — Feature Spec

## Context

Scaffolded beaver projects and this repo's dogfooded Beaver Kit originally leaked environment secrets through multiple channels: generated `.gitignore` templates did not exclude `.env` files, Claude's `sandbox.filesystem.denyRead` globs were narrow, and guard denials went unlogged. These gaps create accident-prone defaults where secrets can be committed or read by agents.

Since 3.0.0 the kit targets Claude Code only. The Codex guard that once added command-level protections was removed with Codex support (plan: `.beaver/plans/.archive/remove-codex/00-overview.md`). The protections below are the ones the Claude-only kit ships today, and the gaps against the removed guard are recorded under "Known limits".

## Root Cause / Key Finding

The scaffold templates treated secret-file protection as afterthought configuration rather than a first-class default. Environment variables (`.env`, `.env.local`, `.env.*.local`) were never explicitly ignored in generated projects, relying on developer memory to add them post-scaffold. Claude's file-read sandbox was narrowly scoped (`.env` only).

Additionally, guard decisions (write-scope ACL denials) happened silently — no audit trail meant denials could only be discovered through interactive testing or failure reproduction, not visibility into what was actually blocked.

## Solution / Pattern

### Gitignore Template: .env, .env.*, and Audit Log

Scaffolded projects and this repo's dogfood `.gitignore` now include an explicit `# Environment variables` section:

```
.env
.env.local
.env.*.local
!.env.example
.agents/audit.log
```

This ensures:
- `.env` files are never accidentally committed (and resurfaced in history via git reflog).
- `.env.example` is trackable for team sharing of required keys.
- `.agents/audit.log` (the guard audit trail, see below) remains local-only and untracked.
- The react-vite and chrome-extension scaffolds emit the same `gitignoreTemplate()` from `src/scaffold/react-vite/templates/gitignore.ts`.

### Claude: Expanded sandbox.filesystem.denyRead

Inert in this kit: see "Sandbox: inert in this kit" below.

Claude's sandboxed file-read protection is configured via `sandbox.filesystem.denyRead` in `.claude/settings.json` (both scaffolded and dogfood instances). The 8-entry deny list is written directly in `kit-assets/.claude/settings.json`, the asset that both the dogfood regen and `buildKitFileMap()` read. No TypeScript constant holds it.

**In `kit-assets/.claude/settings.json`:**
```json
{
  "sandbox": {
    "filesystem": {
      "denyRead": [
        "**/.env",
        "**/.env.*",
        "**/*.pem",
        "**/*.key",
        "**/credentials*",
        "**/secrets*",
        "~/.ssh/**",
        "~/.aws/**"
      ]
    }
  }
}
```

These globs are meant to block Claude from reading:
- `.env` and variant files (environment configuration)
- `.pem` and `.key` files (TLS/SSH keys)
- Files named `credentials*` or `secrets*` (generic secret holders)
- System credential stores at `~/.ssh/` and `~/.aws/` (home-directory keys and config)

The asset never sets `sandbox.enabled`. Whether `denyRead` is enforced without it, and on native Windows, is **unverified** (see Known limits).

The `~/` prefix is [officially supported](https://code.claude.com/docs/en/sandboxing) by Claude Code's sandbox glob matcher and expands to the user's home directory at enforcement time (from earlier research, not re-verified).

### Claude: sandbox.credentials (dedicated credential protection)

Inert in this kit: see "Sandbox: inert in this kit" below.

Claude Code v2.1.187+ supports a `credentials` block (alongside `denyRead`) for stronger, more targeted credential protection (from earlier research, not re-verified). While `denyRead` globs alone only block file reads, `credentials` entries with `mode: "deny"` both deny the file read AND automatically unset named environment variables before every sandboxed Bash command executes (from earlier research, not re-verified).

**Why this matters:** A credential sitting in the process environment (e.g., `AWS_SECRET_ACCESS_KEY` injected by a developer's shell rc file) can still be leaked by agents even if the file is blocked by `denyRead`. The `credentials` block closes this gap — it unsets the variable so accidental reads or exfiltration attempts via the environment fail predictably.

**In `kit-assets/.claude/settings.json`:**
```json
{
  "sandbox": {
    "filesystem": { "denyRead": [ /* 8 globs, listed above */ ] },
    "credentials": {
      "files": [
        { "path": "~/.aws/credentials", "mode": "deny" },
        { "path": "~/.ssh", "mode": "deny" }
      ],
      "envVars": [
        { "name": "AWS_ACCESS_KEY_ID", "mode": "deny" },
        { "name": "AWS_SECRET_ACCESS_KEY", "mode": "deny" },
        { "name": "AWS_SESSION_TOKEN", "mode": "deny" },
        { "name": "GITHUB_TOKEN", "mode": "deny" },
        { "name": "NPM_TOKEN", "mode": "deny" }
      ]
    }
  }
}
```

**The two mechanisms are complementary, not a replacement:**
- `denyRead` stays in place as defense-in-depth for a broader glob set (`.pem`, `.key`, `credentials*`, `secrets*`, etc.). It blocks any file matching those patterns, regardless of whether the `credentials` block knows about it.
- `credentials` explicitly lists files and environment variables that pose the highest risk, combining both file-read denial and variable unset into one targeted block.

**Mode options:** File entries only support `mode: "deny"` (environment variables also accept `mode: "mask"` — substitutes a per-session sentinel so tools like `gh`/`npm` keep working — but mask is only honored in user/managed settings, not project-level `.claude/settings.json` or `.claude/settings.local.json`). We use `"deny"` here for clarity: the credential is not available, period. (From earlier research, not re-verified.)

**Single source of truth:** `kit-assets/.claude/settings.json` is the asset read by both the dogfood regen script and `buildKitFileMap()` (which generates scaffolded projects), so editing the asset once keeps both kit instances in sync automatically, the same way the gitignore template is shared. The asset has one token, `{{scriptsDir}}`, in the UserPromptSubmit hook command; the deny, ask and sandbox lists have no token and are identical in every render.

### Sandbox: inert in this kit

`sandbox.filesystem.denyRead` and `sandbox.credentials` are written in `kit-assets/.claude/settings.json`, but that asset never sets `sandbox.enabled`, so they have no effect by default. From the Claude Code docs summary (partly summarised, not re-verified): the sandbox is off by default, runs on macOS, Linux and WSL2 only (not native Windows), `denyRead` does not stop the Read tool, and `credentials` affects sandboxed Bash only. The globs are broad and stay inert; they would apply only if a user enables the sandbox. The `sandbox` block is unchanged (a test checks it).

### Claude: Two Layers (native rules and command-guard hook)

Shell command protection has two layers. Both are accident prevention, not a security boundary.

**Layer 1, native rules** in `kit-assets/.claude/settings.json`, enforced by Claude Code with no hook:

- `permissions.deny`, 31 rules:
  - `Bash(git X*)` and `PowerShell(git X*)`, 9 each, for `push`, `commit`, `merge`, `rebase`, `tag`, `branch -D`, `branch -d`, `reset --hard`, `clean`. This is the same list as `GUARDED_GIT` in the core.
  - 13 `Read(...)` rules for secret files (see Secret reads).
- `permissions.ask`, 9 rules: network commands (see Network Egress).

**Layer 2, hook `.claude/scripts/command-guard.mjs`**, registered as a `PreToolUse` hook on `Bash|PowerShell` in exec form (`command: "node"`, `args: ["${CLAUDE_PROJECT_DIR}/.claude/scripts/command-guard.mjs"]`), with `timeout: 10` and `onFailure: "block"`. The logic is in `.beaver/scripts/command-guard-core.mjs`: pure, no IO. The adapter reads stdin and writes the audit line. The core splits a command into simple commands with a tokeniser (never regex over raw text) and looks only at command words and operands. Quoted text is data, so `echo "git push"` and `rg "git push" src` pass.

What the hook denies beyond layer 1:

- **Guarded git** in spellings the native prefix rules miss: `git -C p push`, `-c k=v`, `--git-dir`, `--work-tree`, `--namespace`, `--config-env`, `--attr-source` (separate and `=` forms), `branch --delete`, clustered flags such as `-fd`, the flag anywhere in the arguments, `git.exe`, and quoted or absolute git paths. Wrappers (`timeout`, `time`, `nice`, `nohup`, `stdbuf`, `command`, `builtin`, `exec`, `xargs`, `sudo`, `env`, `winpty`), `$(..)`, backticks, subshells, and nested `bash|sh|zsh -c`, `pwsh|powershell -Command`, `cmd /c`, `eval` and `iex` are unwrapped. Nesting deeper than 8 levels is denied.
- Deliberate parity: `git tag -l`, `git clean -n`, `git push --help` and `git merge --abort` are denied too. The native plain-form rule denies them anyway.
- **Secret reads**, see below.
- **Environment dumps**: Bash `env` with no command after its options and assignments (`env -0`, `env A=1`) and `printenv` with no name; PowerShell `Get-ChildItem`, `gci`, `ls`, `dir`, `Get-Item` and `gi` on `env:` (including wildcards), and `[Environment]::GetEnvironmentVariables()`. `env A=1 npm test`, `printenv PATH`, `$env:PATH` and `gci env:PATH` are allowed.

The hook allows `git show`, `git log --grep=push`, `git stash push`, `git help push`, `git branch -a`, `git reset --soft`, `pull`, `cherry-pick` and `revert`. Native `Bash(git merge*)` and `Bash(git commit*)` have no space before `*`, so plain `git merge-base` and `git commit-tree` are still denied by layer 1. That is existing behaviour and stays.

#### Secret reads

Layer 1 has 13 `Read(...)` rules: `**/.env`, `**/.env.local`, `**/.env.*.local`, `**/.env.production`, `**/.env.staging`, `**/*.pem`, `**/*.key`, `~/.ssh/**`, `~/.aws/**`, `**/credentials.json`, `**/secrets.json`, `**/secrets.yml`, `**/secrets.yaml`. The hook uses the same data (`SECRET_GLOBS`, `SECRET_HOME_DIRS`), and a test keeps the two equal.

- `.env.development` and `.env.test` stay readable. By Vite and Next convention they hold committed, non-secret defaults, and the real secrets go in `.env.*.local`, which is denied. `.env.example` and `src/credentials.ts` stay readable. `.env.staging` is denied, because it names a deployed environment like `.env.production`.
- Home-directory rules are anchored at home only. `Read(~/.ssh/**)` does not match `.ssh` in another folder. The hook counts `.ssh` and `.aws` only directly under a home path: `~`, `$HOME`, `${HOME}`, `$env:USERPROFILE`, `$env:HOME`, `/home/<user>`, `/Users/<user>`, `<drive>:/Users/<user>`, `/c/Users/<user>`, `/root`.
- Mutual limits: the Read rules cover the Read tool and, per the docs summary (unverified), some Bash file commands. The hook covers shell readers only: Bash `cat`, `tac`, `nl`, `less`, `more`, `head`, `tail`, `grep`, `egrep`, `fgrep`, `rg`, `sed`, `awk`, `strings`, `bat`, `od`, `xxd`, `hexdump`, `base64`, `jq`, `cut`, `sort`, `uniq`, `diff`; PowerShell the same plus `Get-Content` (`gc`, `type`, `cat`) and `Select-String` (`sls`); and input redirection `< secret` on any command.
- Deliberately allowed, because they do not print the file: `cp .env.example .env`, `> .env`, `source .env`, `node --env-file=.env`, `ls -la .env`, `test -f .env`, `rm .env`.

#### Known misses

By design, not bugs. The core header lists the same set. Each of these gets past the hook, and layer 1 does not cover them either.

- Other interpreters and execution paths: `node -e`, python, scripts, npm scripts, MCP or other execution tools, `Start-Process`, .NET file APIs.
- Git: aliases and `-c alias.x=push`; `git show HEAD:.env` (reads a secret through git).
- Indirection: variables (`$g push`), base64 and `-EncodedCommand`, `bash <<EOF` (heredoc body), `find -exec`, `echo .env | xargs cat`, `grep -r KEY .`, brace expansion, `cd ~ && cat .ssh/id_rsa`, `cp .env x && cat x`.
- Environment: `set`, `export -p` and `declare -p`.
- Option abbreviations (`--exclu` for `--exclude`) and jq `--args` positionals.
- Commands missing from the option table: their short options never take a value, so the next word can be read as a file. This can only over-deny.

Parsing facts in the current core:

- Arithmetic `((..))` and `$((..))` are tracked, so `<<` inside them is a shift, not a heredoc.
- Bash `${..}` bodies are scanned for substitutions.
- `cmd /c`, `cmd /k`, `cmd //c` and `cmd //k` are all unwrapped.
- PowerShell without `-Command` takes the first positional as the command (`powershell "git push"`).
- Reader options are looked up per command. An unknown option never consumes the next word, so that word is checked as a file. This over-denies by design.

#### Hook behaviour

| Case | Result |
|---|---|
| tool is not Bash or PowerShell | exit 0, silent |
| allow | exit 0, silent, no log |
| deny | one audit line, then JSON `permissionDecision: "deny"`, exit 0 |
| empty or malformed stdin, or `command` not a string | stderr message, exit 2 |
| core missing or throws | stderr message, exit 2 |
| audit-log missing or failing | still denies, no log |

Deny reasons are fixed text (for example `git push is human-only`) and never contain the command, because the command can carry secrets. The adapter changes to the project root before it logs, since a session's shell may have moved.

#### Failure and version table (unverified unless marked)

| Situation | Expected result | Status |
|---|---|---|
| Claude Code with `onFailure` (docs summary: v2.1.295+) | crash, timeout, invalid JSON or missing adapter block: block | docs summary, partly; not tested live |
| spawn error (node missing) | block | expected from the docs; unverified |
| older versions that know `args` | internal errors exit 2 and block; missing node or adapter, and timeouts, fail open | reasoning; unverified |
| older versions that ignore `args` | bare `node` gets the JSON on stdin, SyntaxError, exit 1: fails open; native rules remain | reasoning; unverified |
| older versions that reject unknown hook keys | could discard the whole settings file, which would also drop layer 1 | unverified; the activation phase did not settle it |

#### Verified live and not verified

Verified live (plan 03 Notes, 2026-11-29):

- By the user, in the running CLI session, version 2.1.316: `git -C . tag -l` was denied in Bash and PowerShell (transcript and audit log). The transcript shows `PreToolUse:Bash hook error: git tag is human-only...`.
- A child session, version 2.1.330 (desktop app), opened by the main session with the user's approval: `git status` ran, and `git -C . tag -l` was denied in Bash.
- The canary, by the user (new session, hook without `onFailure`): `git status`, `validate-plans` and `npm test` ran in Bash and PowerShell with no hook error, and an audit line `git tag is human-only` was written.

After these live checks the core was changed again in a final review. For both versions, the denial behaviour of that final core is covered by tests and matrices only, not by a live denial.

Not verified live: a failing hook actually blocking; a PowerShell denial in a freshly started session (tests cover it with payloads only); a fresh start on 2.1.316 or older; how versions before 2.1.295 treat `onFailure`.

#### Measured cost

Measured on the phase 01 core (the core as recorded in plan 01 Notes, not the final core; not re-run here). Node v22.20.0, Windows 10, 2026-11-29: median of 20 adapter spawns 41.0 ms for an allow and 44.9 ms for a deny; bare `node -e 0` 33.7 ms. The worst of 30 hostile 100 KB command shapes took 30 ms per call.

#### Recovery (human, outside Claude Code)

1. Work in a terminal outside Claude Code. Hooks do not run there. Read, Edit and Write in Claude still work.
2. Emergency stop: the user sets `"disableAllHooks": true` in their own `.claude/settings.local.json`, restarts, and removes it afterwards. This also disables agent-guard.
3. Repo fix: `git restore --source=<last good commit> -- .claude/settings.json kit-assets/.claude/settings.json`, then restart.
4. Scaffolded project: delete the `Bash|PowerShell` entry from `.claude/settings.json`, or rerun `beaver --ai` (which overwrites the file; see below).

`onFailure: "block"` makes `node` on PATH, the adapter, and `command-guard-core.mjs` (under `.beaver/scripts/`) a hard dependency of every shell call. A partial checkout or a missing `node` therefore blocks both Bash and PowerShell until the repo is restored.

#### Rerun overwrites personal rules

`.claude/settings.json` is overwritten by an `--ai` rerun. The kit-only writer calls `writeProjectFile`, which replaces the file, and only the agent memory indexes are kept. Personal rules belong in `.claude/settings.local.json`, which the kit never writes. This is existing behaviour, now tested and documented.

### Network Egress: permissions.ask (Claude)

Network commands (`curl`, `wget`, `Invoke-WebRequest`) can silently send file contents or environment variables to external hosts. The Claude side uses an ask tier:

```json
{
  "permissions": {
    "ask": [
      "Bash(curl*)",
      "Bash(wget*)",
      "Bash(Invoke-WebRequest*)",
      "PowerShell(curl*)",
      "PowerShell(wget*)",
      "PowerShell(Invoke-WebRequest*)",
      "PowerShell(Invoke-RestMethod*)",
      "PowerShell(iwr*)",
      "PowerShell(irm*)"
    ]
  }
}
```

When an agent issues a network command, Claude Code prompts the user for approval before execution. The user can review the command and its arguments before approving, denying, or canceling. This is a prompt, not a denial.

The `ask` list has 9 rules, all shown in the JSON above. The hook never looks at network commands. `curl` and `wget` stay `ask` by decision.

### Guard Audit Log: .agents/audit.log

Each denial by one of the two Claude guard adapters appends one line to `.agents/audit.log` (gitignored, local-only): `.claude/scripts/agent-guard.mjs` for write-scope denials (path resolution is described in the beaver-kit spec, "Path guarding"), and `.claude/scripts/command-guard.mjs` for shell command denials. The line never contains the command text.

```
<ISO 8601 timestamp> | <agent_type or "unknown"> | deny | <reason, truncated to 150 chars>
```

The log is written by `audit-log.mjs` (kit scripts directory), which both guards call. The helper creates `.agents/` on first write and wraps all file I/O in try/catch, so a logging failure never breaks the guard.

**Hard Limitation:** Claude's native `permissions.deny` and `permissions.ask` rules and its `sandbox` denials are enforced inside Claude Code itself, with no hook firing. These denials are **never logged**. Only denials from the two guard adapters (write scope and shell commands) reach the audit log. This is a documented limitation, not a bug.

## Known limits

The Codex guard (`codex-permission-guard.mjs`) ran only in Codex sessions, so Claude sessions never had its protections, and removing Codex removes nothing a Claude user had. The table compares what the removed guard covered with what the Claude side covers now. It is a record of gaps, not a claim that the Claude side equals the removed guard.

| Removed Codex guard covered | Claude side now | Status |
|---|---|---|
| git push, commit, merge, rebase, tag, branch -D/-d, reset --hard, clean | the same list as `Bash(...)` and `PowerShell(...)` rules in `permissions.deny`, plus the hook, which also catches `-C`, `-c`, wrapper and nested-shell spellings | Equal for the plain forms, in both shells. Known misses remain (git aliases, `-c alias.x=push`, variables). |
| `cat`/`grep` and similar reads of `.env`, `*.pem`, `*.key`, credentials, secrets, `.ssh`, `.aws` | 13 `Read(...)` rules, plus the hook's shell-reader list for Bash and PowerShell | Partly equal. The Read rules cover the Read tool; the hook covers shell readers. Misses are listed under Two Layers. |
| bare `env` / `printenv` denied | hook denies environment dumps in Bash and PowerShell; `sandbox.credentials` unsets five named variables, inert here | Equal for the dump forms. `set`, `export -p` and `declare -p` are missed. |
| `curl` / `wget` / `Invoke-WebRequest` denied | `permissions.ask` in both shells | Weaker: a prompt, not a denial. Kept as `ask` by decision. |
| each denial written to `.agents/audit.log` | both guard adapters log their denials | Weaker for native denials only: native rules and sandbox denials never reach the log. |
| write scope (`agent-guard-codex.mjs`) | `.claude/scripts/agent-guard.mjs`, same core | Equal. |

**Unverified:** `denyRead` without `sandbox.enabled`. The asset never sets `sandbox.enabled`. Whether `denyRead` takes effect without it, and on native Windows, has not been checked against the current Claude Code docs.

**Lost with the Codex guard:** the nine executable Codex guard tests and the unknown-audit-line test.

**Tests now cover the denials:** `test/command-guard-core.test.ts` (13 `it`s, command matrices), `test/command-guard.test.ts` (12, spawns the adapter with payloads) and `test/command-guard-settings.test.ts` (8, checks the rendered settings against the core lists and spawns the registered command and args). The tests feed payloads to the scripts; no test runs a denied command.

**Tracking:** the Claude-side gap was backlog/0024 (`source` points to `.beaver/plans/.archive/remove-codex/`), resolved by plan `claude-command-guard`.

## Key Decisions

### What This Is NOT (Prominent Caveat)

**These measures are accident-prevention and defense-in-depth, NOT a security boundary.**

- **Not sandboxing.** Command rules match Bash command text. A different command or binary can reach the same file or host. Bash file operations are not scope-checked by the write guard (see beaver-kit, "Hard boundary ⇔ no Bash").
- **Not anti-exfiltration.** A prompt-injected agent can still send data through a tool or command that no rule covers.
- **Not unbypassable.** A compromised or adversarially-prompted agent can work around the rules. The real security boundary lives at the OS and sandbox level, not in these settings.

**The actual value:** These measures catch the common accidental cases — a distracted developer, a prompt that naively reads `.env`, an agent that defaults to `curl` — without blocking normal development. They are one layer of defense-in-depth, not the only layer.

### Single Source of Truth: kit-assets/.claude/settings.json

The sensitive-file list and the command rules are written in one asset, `kit-assets/.claude/settings.json`. It is rendered into both the dogfood `.claude/settings.json` and every scaffolded kit. The file has one token, `{{scriptsDir}}`, in the UserPromptSubmit hook command; its deny, ask and sandbox lists have no token and are identical in every render. Changes to sensitive-path coverage edit that file. The hook's copies of these lists (`GUARDED_GIT`, `SECRET_GLOBS` and `SECRET_HOME_DIRS` in `command-guard-core.mjs`) must match it: `test/command-guard-settings.test.ts` fails if they diverge.

### Gitignore: Shared Template, Scope

The react-vite and chrome-extension scaffolds use the same `gitignoreTemplate()` from `src/scaffold/react-vite/templates/gitignore.ts`, so `.env` and audit-log exclusions apply to both. The backend scaffold has its own template, `src/scaffold/backend/templates/gitignore.ts`. It always excludes `.env`, `.env.local`, `.env.*.local`, `.env.production`, `.env.staging` and `*.tmp`, and with JWT also `data/users.json` (password hashes).

Both templates ignore `.env`, `.env.local`, `.env.*.local`, `.env.production` and `.env.staging`, and keep `.env.example` committable. `.env.development` and `.env.test` are not ignored, matching the files Layer 1 leaves readable. A team that commits `.env.production` for public build-time values needs `git add -f`.

Backend Docker: `src/scaffold/shared/docker.ts` emits a `.dockerignore` that keeps `.env*` (but not `.env.example`), `data/users.json` and `*.tmp` out of the image. The generated backend config rejects a missing, empty or under-32-character `JWT_SECRET`, and `.env.example` ships it empty. Docker builds have not been run.

The template itself is static (no cart-conditional sections), keeping it maintenance-free: environment variables should be ignored unconditionally, regardless of project configuration.

### Audit Log Rotation and Retention

The audit log (`audit-log.mjs`) appends indefinitely — no rotation, no cleanup, no configurability. This is an accepted trade-off:
- **Pro:** Simplicity; long-lived projects accumulate a diagnostic trail without explicit management.
- **Con:** The log grows unbounded; projects with many guard denials will accumulate noise.

Rotation and retention are speculative requirements (not in the original plan) and are deferred to future work if they become a pain point. For now, the log is local-only and gitignored, so the noise is not shared or persisted in version control.

## Related Files

- `kit-assets/.claude/settings.json` — single source-of-truth asset (read by both dogfood regen and scaffolded projects via `readAsset()`)
- `kit-assets/.claude/scripts/agent-guard.mjs` — Claude write-scope ACL guard (calls `appendAuditLog`); dogfood copy at `.claude/scripts/agent-guard.mjs`
- `kit-assets/.claude/scripts/command-guard.mjs` — Claude shell-command adapter (`Bash|PowerShell` PreToolUse hook); dogfood copy at `.claude/scripts/command-guard.mjs`
- `kit-assets/scripts/command-guard-core.mjs` — pure shell-command checker imported by the command-guard adapter (dogfood: `.beaver/scripts/command-guard-core.mjs`)
- `kit-assets/scripts/audit-log.mjs` — audit-log helper imported by both Claude guards
- `test/command-guard-core.test.ts`, `test/command-guard.test.ts`, `test/command-guard-settings.test.ts` — the executable tests for the two layers
- `.claude/settings.local.json` — personal rules go here; the kit never writes it
- `kit-assets/scripts/agent-guard-core.mjs` — shared ACL logic imported by the Claude guard
- `src/scaffold/shared/kit-setup.ts` — `buildKitFileMap()` and the `readAsset()` asset loader
- `src/scaffold/react-vite/templates/gitignore.ts` — `.gitignore` template (shared by react-vite and chrome-extension)
- `.claude/settings.json` — dogfood Claude provider config (regenerated via `regen-dogfood.ts` from `kit-assets/.claude/settings.json`)
- `.beaver/plans/.archive/security-hardening/` — archived implementation plan (01 scaffold-gitignore, 02 claude-denyread, 03 shared-secret-guard, 04 network-egress, 05 audit-log; also 00-overview and 06-docs-spec-handoff)
