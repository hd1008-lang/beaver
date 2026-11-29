---
title: Security Hardening — Feature Spec
feature: security-hardening
flow: templates
layer: scaffold
status: active
lang: en
related: [features/beaver-kit/beaver-kit.spec.en.md]
keywords: [securityhardening, denyread, credentialspatterns, networkegress, auditlog, gitignore, envfiles, knownlimits]
updated: 2026-11-29
---

# Security Hardening — Feature Spec

## Context

Scaffolded beaver projects and this repo's dogfooded Beaver Kit originally leaked environment secrets through multiple channels: generated `.gitignore` templates did not exclude `.env` files, Claude's `sandbox.filesystem.denyRead` globs were narrow, and guard denials went unlogged. These gaps create accident-prone defaults where secrets can be committed or read by agents.

Since 3.0.0 the kit targets Claude Code only. The Codex guard that once added command-level protections was removed with Codex support (plan: `.beaver/plans/remove-codex/00-overview.md`). The protections below are the ones the Claude-only kit ships today, and the gaps against the removed guard are recorded under "Known limits".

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

### Claude: Command Rules (permissions.deny and permissions.ask)

`kit-assets/.claude/settings.json` also sets `permissions`:

- `permissions.deny` (`Bash(...)` rules, the git commands a human must run): `git push`, `git commit`, `git merge`, `git rebase`, `git tag`, `git branch -D`, `git branch -d`, `git reset --hard`, `git clean`.
- `permissions.ask`: `Bash(curl*)`, `Bash(wget*)`, `Bash(Invoke-WebRequest*)`.

No `Read(...)` deny rule exists, and no rule names the PowerShell tool.

### Network Egress: permissions.ask (Claude)

Network commands (`curl`, `wget`, `Invoke-WebRequest`) can silently send file contents or environment variables to external hosts. The Claude side uses an ask tier:

```json
{
  "permissions": {
    "ask": [
      "Bash(curl*)",
      "Bash(wget*)",
      "Bash(Invoke-WebRequest*)"
    ]
  }
}
```

When an agent issues a network command, Claude Code prompts the user for approval before execution. The user can review the command and its arguments before approving, denying, or canceling. This is a prompt, not a denial.

### Guard Audit Log: .agents/audit.log

Each write-scope denial by the Claude guard `.claude/scripts/agent-guard.mjs` appends one line to `.agents/audit.log` (gitignored, local-only):

```
<ISO 8601 timestamp> | <agent_type or "unknown"> | deny | <reason, truncated to 150 chars>
```

The log is written by `audit-log.mjs` (kit scripts directory), which the guard calls. The helper creates `.agents/` on first write and wraps all file I/O in try/catch, so a logging failure never breaks the guard.

**Hard Limitation:** Claude's native `permissions.deny` and `permissions.ask` rules and its `sandbox` denials are enforced inside Claude Code itself, with no hook firing. These denials are **never logged**. Only write-scope denials from the guard reach the audit log. This is a documented limitation, not a bug.

## Known limits

The Codex guard (`codex-permission-guard.mjs`) ran only in Codex sessions, so Claude sessions never had its protections, and removing Codex removes nothing a Claude user had. The table compares what the removed guard covered with what the Claude side covers now. It is a record of gaps, not a claim that the Claude side equals the removed guard.

| Removed Codex guard covered | Claude side now | Status |
|---|---|---|
| git push, commit, merge, rebase, tag, branch -D/-d, reset --hard, clean | the same list in `permissions.deny` as `Bash(...)` rules | Same list. No rule names the PowerShell tool. |
| `cat`/`grep` and similar reads of `.env`, `*.pem`, `*.key`, credentials, secrets, `.ssh`, `.aws` | `sandbox.filesystem.denyRead`, the same 8 patterns | Weaker or unverified. `sandbox.enabled` is never set, and there is no `Read(...)` deny rule. |
| bare `env` / `printenv` denied | five environment variables in `sandbox.credentials` | Weaker. No command rule; only the five named variables are covered. |
| `curl` / `wget` / `Invoke-WebRequest` denied | `permissions.ask` | Weaker. The user is prompted; the command is not denied. |
| each denial written to `.agents/audit.log` | native denials never reach the log | Weaker. Only write-scope denials are logged. |
| write scope (`agent-guard-codex.mjs`) | `.claude/scripts/agent-guard.mjs`, same core | Equal. |

**Unverified:** `denyRead` without `sandbox.enabled`. The asset never sets `sandbox.enabled`. Whether `denyRead` takes effect without it, and on native Windows, has not been checked against the current Claude Code docs.

**Lost for everyone:** the nine executable Codex guard tests and the unknown-audit-line test went with the Codex guard. No test now executes a command-level denial, so the rules above are not exercised by the test suite.

**Tracking:** the Claude-side gap is not fixed by the Codex removal. Plan `.beaver/plans/remove-codex/04-version-and-close.md` covers filing it as a backlog item.

## Key Decisions

### What This Is NOT (Prominent Caveat)

**These measures are accident-prevention and defense-in-depth, NOT a security boundary.**

- **Not sandboxing.** Command rules match Bash command text. A different command or binary can reach the same file or host. Bash file operations are not scope-checked by the write guard (see beaver-kit, "Hard boundary ⇔ no Bash").
- **Not anti-exfiltration.** A prompt-injected agent can still send data through a tool or command that no rule covers.
- **Not unbypassable.** A compromised or adversarially-prompted agent can work around the rules. The real security boundary lives at the OS and sandbox level, not in these settings.

**The actual value:** These measures catch the common accidental cases — a distracted developer, a prompt that naively reads `.env`, an agent that defaults to `curl` — without blocking normal development. They are one layer of defense-in-depth, not the only layer.

### Single Source of Truth: kit-assets/.claude/settings.json

The sensitive-file list and the command rules are written in one asset, `kit-assets/.claude/settings.json`. It is rendered into both the dogfood `.claude/settings.json` and every scaffolded kit. The file has one token, `{{scriptsDir}}`, in the UserPromptSubmit hook command; its deny, ask and sandbox lists have no token and are identical in every render. Changes to sensitive-path coverage edit that file.

### Gitignore: Shared Template, Scope

The react-vite and chrome-extension scaffolds use the same `gitignoreTemplate()` from `src/scaffold/react-vite/templates/gitignore.ts`, so `.env` and audit-log exclusions apply to both. The backend scaffold has its own `.gitignore` template.

The template itself is static (no cart-conditional sections), keeping it maintenance-free: environment variables should be ignored unconditionally, regardless of project configuration.

### Audit Log Rotation and Retention

The audit log (`audit-log.mjs`) appends indefinitely — no rotation, no cleanup, no configurability. This is an accepted trade-off:
- **Pro:** Simplicity; long-lived projects accumulate a diagnostic trail without explicit management.
- **Con:** The log grows unbounded; projects with many guard denials will accumulate noise.

Rotation and retention are speculative requirements (not in the original plan) and are deferred to future work if they become a pain point. For now, the log is local-only and gitignored, so the noise is not shared or persisted in version control.

## Related Files

- `kit-assets/.claude/settings.json` — single source-of-truth asset (read by both dogfood regen and scaffolded projects via `readAsset()`)
- `kit-assets/.claude/scripts/agent-guard.mjs` — Claude write-scope ACL guard (calls `appendAuditLog`); dogfood copy at `.claude/scripts/agent-guard.mjs`
- `kit-assets/scripts/audit-log.mjs` — audit-log helper imported by the Claude guard
- `kit-assets/scripts/agent-guard-core.mjs` — shared ACL logic imported by the Claude guard
- `src/scaffold/shared/kit-setup.ts` — `buildKitFileMap()` and the `readAsset()` asset loader
- `src/scaffold/react-vite/templates/gitignore.ts` — `.gitignore` template (shared by react-vite and chrome-extension)
- `.claude/settings.json` — dogfood Claude provider config (regenerated via `regen-dogfood.ts` from `kit-assets/.claude/settings.json`)
- `.beaver/plans/.archive/security-hardening/` — archived implementation plan (01 scaffold-gitignore, 02 claude-denyread, 03 shared-secret-guard, 04 network-egress, 05 audit-log; also 00-overview and 06-docs-spec-handoff)
