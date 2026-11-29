---
name: provider-root-discovery-constraint
description: Where kit files may live - Claude-discovered paths stay at root, prose/script/ACL paths may move, scripts never go in .agents/
type: decision
keywords: [root-discovery, basedir, agents-dir, scripts, agent-guard, command-guard, writescope]
updated: 2026-11-29
---

The root-discovery constraint and the `baseDir` mechanism are in the beaver-kit spec
("Root-Discovery Constraint", "Knowledge-Base Folder Structure"). Points the spec does not make:

- The line is tool discovery, NOT "pattern vs project state". That story leaks: `AGENTS.md` is
  heavily project-specific yet pinned to root, because `CLAUDE.md` imports it as `@AGENTS.md`.
- `.agents/` is the exception: it holds only memory and `audit.log`, and no Claude feature
  discovers it. Comments call it a tool-discovery path, but it stays at root because the path is
  hardcoded: `MEMORY_DIR` in `_docs-shared.mjs`, `agent-guard-core.mjs`, `audit-log.mjs`,
  `MEMORY_INDEX_PATH` in `src/scaffold/kit-only/index.ts`, plus agent prose. Moving it is
  possible but would also strand memory in existing projects.
- Anything referenced only by prose, scripts or ACLs may move IF every reference and the
  agent-guard writeScope move with it. `kb()` / `kbDir()` in `buildKitFileMap` do this for
  `plans/`, `docs/`, `backlog/` and `scripts/`; the two root-bound guard adapters and
  `.claude/settings.json` reach the shared scripts through the `{{scriptsDir}}` token.
- Kit scripts are split by ownership: shared in `<baseDir>/scripts/` (including
  `agent-guard-core.mjs`, `command-guard-core.mjs` and `audit-log.mjs`), and only the adapters
  `agent-guard.mjs` and `command-guard.mjs` in `.claude/scripts/`. `.agents/` never holds
  scripts. Skills live in `.claude/skills/`.

**Why:** a moved discovery path makes the agents undiscoverable, and putting shared tooling in
`.claude/` ties the neutral validators to one provider.

**How to apply:** when asked to relocate a folder, first ask whether a tool auto-discovers it.
When asked where a kit script belongs, use the ownership split; do not propose `.agents/`.
See [[kit-shared-seam]].
