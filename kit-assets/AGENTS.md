# {{projectName}}

## Behavioral Guidelines

**Think Before Coding** — state assumptions explicitly; if multiple interpretations exist, present them; if something is unclear, stop and ask.
**Simplicity First** — minimum code that solves the problem; no speculative features, abstractions, or configurability.
**Surgical Changes** — touch only what the request requires; match existing style; every changed line traces to the request.
**Goal-Driven Execution** — turn tasks into verifiable success criteria before starting; loop until verified.

## Project Overview

{{productDescription}}

{{projectSections}}

## Agent Routing

| Task / trigger | Agent | Notes |
|---|---|---|
| Brainstorming / trade-off analysis / "what's the best approach?" before any change | `advisor` | read-only; deepest source mental model; recommends, never edits |
| Quick factual lookup about the code/docs (answer + `path:line`) | `scout` | read-only; cheap; for facts, not design reasoning |
| Decomposing a story into a resumable plan | `planner` | owns `{{plansDir}}/`; writes phase files only, never code |
| Analyzing requirements, writing/updating feature docs | `docs-writer` | owns `{{docsDir}}/`; rebuilds INDEX.md after every change |{{extraRoutingRows}}

**PARK RULE (anti-loop):** when executing a step/phase, if it fails twice and the cause isn't fixable right now (missing info, needs a user decision, environment, or out-of-scope), STOP — don't retry a third time. Set the phase `status: blocked`, file a `{{backlogDir}}/<id>` entry (record what was already tried so it isn't repeated), link both ways, tell the user it was parked, and move on to the next workable item. See `{{backlogDir}}/README.md`.

Each agent has persistent memory at `.agents/memory/<agent>/` — one fact per `<slug>.md` (flat frontmatter: `name` = slug, `description` ≤ 150 chars, `type: gotcha | decision | feedback | reference`, `keywords: [1–8 lowercase terms]`, `updated: YYYY-MM-DD`) plus a generated `MEMORY.md` index (`node {{scriptsDir}}/build-memory-index.mjs` — never hand-edit it). Do NOT use the general assistant for work an agent owns — always delegate. Sole exception: the main session writes `advisor`'s memory entries on its behalf (below).

**MEMORY-FIRST RULE:** before starting a task, read your own `.agents/memory/<agent>/MEMORY.md` index (if you have one), then grep `^keywords:` and `^description:` across `.agents/memory/*/` for the task's terms (other agents' memory is read-only to you), open at most 5 best-matching entries, and verify any path or symbol an entry names against the real code before relying on it. When you learn something: update an existing entry before creating a new one; one fact per file; rerun `build-memory-index.mjs` (no shell access: say in your report that it must be rerun). `advisor` never writes: it returns the complete entry (path, frontmatter, body), or update/delete instructions, verbatim in its report. The main session applies them under `.agents/memory/advisor/` and reruns `build-memory-index.mjs`; no other agent may write there, so a subagent that called `advisor` passes the text up unchanged.

**MEMORY LIFECYCLE:** agent memory is short-term, not an append-only log. `node {{scriptsDir}}/validate-structure.mjs` enforces valid entry frontmatter, an up-to-date index, ≤ 60 lines per entry (fails at 120) and ≤ 60 entries per agent (fails at 120). Durable, architecture-level truth gets promoted into `{{docsDir}}/` and the entry deleted; one-off fix notes already recorded in `{{plansDir}}/` or `{{backlogDir}}/` don't belong there. Any change that renames a path/scope/convention must `grep -rl <old> .agents/memory/` and update or delete the matching entries in the same change. Over budget, on a `legacy format` warning, or when archiving a plan, run the project's memory-retro skill.

## Task Documentation Convention

After any non-trivial fix or new pattern: copy `{{docsDir}}/_template.md`, fill the frontmatter, save as `{{docsDir}}/features/<feature>/<topic>.en.md` (or `{{docsDir}}/architecture/` for cross-cutting topics), then run `node {{scriptsDir}}/build-docs-index.mjs` and commit the doc together with `INDEX.md`. Validate with `node {{scriptsDir}}/lint-docs-frontmatter.mjs`.

**DOCS-FIRST RULE:** for any request to describe, explain, or modify a documented feature, you MUST grep `{{docsDir}}/` frontmatter and read the relevant docs BEFORE opening source files — and state what the docs already covered. Start at `{{docsDir}}/INDEX.md`.

**Operating loop:** finish a non-trivial task → write a doc from `{{docsDir}}/_template.md` → rebuild `INDEX.md` → commit together; agents record what they learn per the MEMORY-FIRST RULE (`advisor` returns its entries for the main session to write).

## Provider Adapters

**Claude Code**: entry point `CLAUDE.md` (thin `@AGENTS.md` adapter). Subagents: `.claude/agents/*.md`. Skills: `.claude/skills/`. Workspace config: `.claude/settings.json` (env vars, tool permissions — `allow`/`ask`/`deny` — and hooks). Write-scope enforcement: `.claude/scripts/agent-guard.mjs` (`PreToolUse` hook). Shell-command guard: `.claude/scripts/command-guard.mjs` (`PreToolUse` hook on `Bash`/`PowerShell`, logic in `{{scriptsDir}}/command-guard-core.mjs`) denies dangerous git, secret-file reads and environment dumps — accident prevention, not a security boundary.
