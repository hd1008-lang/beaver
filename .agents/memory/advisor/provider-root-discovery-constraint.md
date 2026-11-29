---
name: provider-root-discovery-constraint
description: Where kit files may live - tool-discovered paths stay at root, prose/script/ACL paths may move, scripts never go in .agents/
type: decision
keywords: [root-discovery, basedir, agents-dir, scripts, agent-guard, writescope]
updated: 2026-11-29
---

The root-discovery constraint and the `baseDir` mechanism are in the beaver-kit spec
("Root-Discovery Constraint", "Knowledge-Base Folder Structure"). Points the spec does not make:

- The line is tool discovery, NOT "pattern vs project state". That story leaks:
  `.agents/memory/` is project state but sits at root because it shares `.agents/` with skills,
  and `AGENTS.md` is heavily project-specific yet pinned to root.
- Anything referenced only by prose, scripts or ACLs may move IF every reference and the
  agent-guard writeScope move with it. `kb()` / `kbDir()` in `buildKitFileMap` do this for
  `plans/`, `docs/`, `backlog/` and `scripts/`; the root-bound guard adapters import the shared
  scripts through the `{{scriptsDir}}` token.
- Kit scripts are split by ownership: shared in `<baseDir>/scripts/`, Codex-only in
  `.codex/scripts/`, and only `agent-guard.mjs` in `.claude/scripts/`. `.agents/` holds memory
  and Codex skill twins, never scripts. The shared adapters' core is
  `scripts/agent-guard-core.mjs`.

**Why:** a moved discovery path makes the agents undiscoverable, and putting shared tooling in a
provider folder ties the neutral validators to that provider.

**How to apply:** when asked to relocate a folder, first ask whether a tool auto-discovers it.
When asked where a kit script belongs, use the ownership split; do not propose `.agents/`.
See [[kit-shared-seam]].
