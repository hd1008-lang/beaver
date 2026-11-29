@AGENTS.md

AGENTS.md (repo root) is the canonical project document for beaver — behavioral
guidelines, project overview, agent routing, PARK RULE, and DOCS-FIRST rule all live there.
Read it first and in full. This file only adds Claude Code specifics.

## Claude Code specifics

Skills: `.claude/skills/beaver-conventions` (architecture depth), `.claude/skills/beaver-docs`
(how to query the knowledge base), `.claude/skills/beaver-memory-retro` (memory hygiene).

- `.claude/settings.json` — workspace config: environment variables, tool permissions
  (`allow`/`ask`/`deny`), and hook registration.
- `.claude/scripts/agent-guard.mjs` — Claude adapter enforcing each agent's `writeScope`
  boundary via a `PreToolUse` hook on `Write`/`Edit`/`MultiEdit`.
- `.claude/scripts/command-guard.mjs` — Claude adapter for a `PreToolUse` hook on `Bash`/`PowerShell`
  that denies dangerous git, secret-file reads and environment dumps (accident prevention, not a
  security boundary).

