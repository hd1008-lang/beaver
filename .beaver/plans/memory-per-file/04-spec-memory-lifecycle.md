---
phase: 04
title: Rewrite the beaver-kit spec's Agent Memory Lifecycle section
status: pending
depends_on: [02]
---

**Owner:** `docs-writer`. Can run in parallel with phase 03 (both depend only on 02); it must
not conflict with phase 03's promotion step — if both touch the same section, finish phase 03
step 6 first.

## Goal

`.beaver/docs/features/beaver-kit/beaver-kit.spec.en.md` describes the shipped per-file memory
format, the generated index, MEMORY-FIRST retrieval, the new validator rules, and the removal of
`memory: project`; INDEX.md is rebuilt and frontmatter lint passes.

## Steps

- [ ] Rewrite §"Agent Memory Lifecycle" (~lines 195–202): layout (`MEMORY.md` generated index +
  `<slug>.md` per fact), entry frontmatter schema, index line format, MEMORY-FIRST retrieval and
  write protocol (including: `advisor` returns entries and the main session writes them, per
  00-overview decision 4), validator budgets (per-entry 60/120 lines, 60/120 entries, description/keywords/
  type/updated/name rules, stale-index error, legacy = WARN only, no TTL), retro triggers, and the
  `build-memory-index.mjs` "never overwrite legacy" rule. Cite decision source `plans/memory-per-file/`.
- [ ] Update the other references in the same spec: `:102-103` (registry `memory` field seeds the
  index; `.agents/memory/<name>/` prefix covers all entry files), `:148` / `:170` (shared files +
  validator row now include `build-memory-index.mjs` and per-file checks instead of
  "15 bullets/100 lines"), `:174-175` (seed = empty generated index; retro is per-entry), and
  `:270` (Claude native memory is intentionally NOT used — no `memory: project`; all providers use
  `.agents/memory/`).
- [ ] Bump the spec's `updated:` frontmatter to the edit date and add keywords
  `memoryfirst`, `memoryindex` (single-token, no hyphens — docs index splits on them).
- [ ] Run `node .beaver/scripts/build-docs-index.mjs`.
- [ ] Run `node .beaver/scripts/lint-docs-frontmatter.mjs`.

## Verify

- `node .beaver/scripts/lint-docs-frontmatter.mjs` exits 0.
- `grep -n "15 bullets" .beaver/docs/features/beaver-kit/beaver-kit.spec.en.md` → no hits.
- `grep -n "MEMORY-FIRST\|build-memory-index" .beaver/docs/features/beaver-kit/beaver-kit.spec.en.md` → hits in §Agent Memory Lifecycle.
- `.beaver/docs/INDEX.md` keyword index contains `memoryfirst` and `memoryindex`.

## Notes / risks

- docs-writer cannot write `.beaver/plans/`; it reports completion and dev/main thread ticks the
  boxes and updates the 00-overview table.
- Line numbers were read on 2026-11-02; anchor on section headings.
