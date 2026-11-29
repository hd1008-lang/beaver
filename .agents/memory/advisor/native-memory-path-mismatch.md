---
name: native-memory-path-mismatch
description: Claude `memory: project` frontmatter points agents at .claude/agent-memory/<agent>/ (empty, guard-denied) while real memory lives in .agents/memory/<agent>/ — split-brain.
metadata:
  type: project
---

`agentMemoryFrontmatter()` in `src/scaffold/shared/harness-setup.ts` (~line 89) emits `memory: project` on every memory-bearing Claude agent. Claude Code's native subagent memory then (a) auto-loads `.claude/agent-memory/<agent>/MEMORY.md` — empty in this repo (dirs exist, no files) — and (b) injects per-file memory instructions telling the agent to write there. agent-guard-core.mjs only allows `.agents/memory/<agent>/`, so read-only agents (advisor) can't write the native path. Result observed 2026-11-02: advisor + docs-writer write native-style per-file memories into `.agents/memory/`, dev + planner keep the bullet-list MEMORY.md — two formats coexist.

**Why:** the vendor-neutral `.agents/memory/` path was chosen so Codex works too; the native flag was never reconciled with it.

**How to apply:** any memory redesign should drop `memory: project` (keep the registry `memory` boolean for seeding) and put the per-file protocol in AGENTS.md + onboarding text instead. Related: [[harness-term-blast-radius]].
