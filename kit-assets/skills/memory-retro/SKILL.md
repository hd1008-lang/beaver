---
name: {{slug}}-memory-retro
description: Memory hygiene retro for {{projectName}} agent memory (one entry per file under .agents/memory/<agent>/). Use when validate-structure.mjs warns an agent is over its entry budget or reports a "legacy format" MEMORY.md, when archiving a completed plan, or when asked to "clean up memory" / "memory retro" / "dọn memory". Dedupes, deletes stale entries, and promotes durable facts to {{docsDir}}/.
---

# Memory Retro

Agent memory (`.agents/memory/<agent>/`) is SHORT-TERM: recent gotchas, temporary state, and facts not yet stable enough for `{{docsDir}}/`. Each fact is one `<slug>.md` entry with flat frontmatter (`name`, `description`, `type`, `keywords`, `updated`); `MEMORY.md` is a GENERATED index — never hand-edit it. Budget: **≤ 60 lines per entry and ≤ 60 entries per agent** — `node {{scriptsDir}}/validate-structure.mjs` warns over budget and fails at 120 of either.

## Procedure

Go through the target agent's entries one by one; pick exactly one fate per entry:

1. **Delete — stale**: it references a path, scope, or convention that has since changed. Verify against current code/docs before deleting if unsure.
2. **Delete — recorded elsewhere**: it's a one-off fix note already captured in a plan's Resolution section or a `{{backlogDir}}/` entry. Memory must not duplicate plans or backlog entries.
3. **Promote**: it's durable, architecture-level truth (formats, protocols, design rules, invariants). Move it into the relevant `{{docsDir}}/` spec (route to the docs-writer agent), run `node {{scriptsDir}}/build-docs-index.mjs`, then delete the entry from memory.
4. **Keep**: a recent, non-obvious, still-true gotcha that saves future sessions real time. Rewrite for brevity if wordy.
5. **Merge**: overlapping entries become one — fold the content into one file and delete the other.

Then rerun `node {{scriptsDir}}/build-memory-index.mjs` and finish with `node {{scriptsDir}}/validate-structure.mjs` — it must show no memory WARN or error.

`advisor` never writes files: when retro-ing advisor memory, it returns every resulting write and delete verbatim in its report, and the main session applies them and rebuilds the index.

## Migrating a legacy MEMORY.md

A `MEMORY.md` without the GENERATED marker is the old bullet-list format; `validate-structure.mjs` warns `legacy format` and `build-memory-index.mjs` refuses to overwrite it. To migrate one agent:

1. Walk its bullets and give each one fate from the list above.
2. For every bullet you keep, write a `<slug>.md` entry with flat frontmatter (`name` = slug, `description` ≤ 150 chars, `type: gotcha | decision | feedback | reference`, `keywords: [1–8 lowercase terms]`, `updated: YYYY-MM-DD`) and the body.
3. Overwrite `MEMORY.md` with the marker header (copy it from a freshly generated index of another agent, or from the seed).
4. Run `node {{scriptsDir}}/build-memory-index.mjs`, then `node {{scriptsDir}}/validate-structure.mjs`.

## Invalidation rule (applies outside retros too)

Any change that renames a path, scope, or convention MUST run `grep -rl <old> .agents/memory/` and update/delete the matching entries in the same change — stale memory is worse than no memory.
