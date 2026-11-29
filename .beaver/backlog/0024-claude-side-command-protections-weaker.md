---
id: "0024"
title: "Claude-side command protections weaker than the removed Codex guard"
status: open
source: plans/remove-codex/04-version-and-close.md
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
