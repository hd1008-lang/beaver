---
id: "0023"
title: "CI validator steps point at scripts/ that moved to .beaver/scripts/"
status: open
source: plans/.archive/memory-per-file/00-overview.md
severity: medium
created: 2026-11-29
---

## Symptom

`.github/workflows/ci.yml:21-23` run `node scripts/validate-plans.mjs`, `node scripts/validate-structure.mjs` and `node scripts/lint-docs-frontmatter.mjs` (three stale lines), but those scripts live at `.beaver/scripts/` since plan 0017 (top-level `scripts/` no longer exists). CI's validator steps reference missing files, so the per-file memory checks added by plan 0019 are not actually enforced in CI. The Commands section rendered from `test/helpers/beaver-sections.md` (line 13) also still says `node scripts/validate-plans.mjs`; the rendered copy is in `AGENTS.md:26`.

## Tried

Nothing yet: found while planning `plans/.archive/memory-per-file/` and deliberately left out of its scope.

## Why parked

Out of scope for plan 0019 (memory-per-file); it touches CI config and the regenerated dogfood `AGENTS.md`.

## Suggested direction

Point all three CI steps (and the `beaver-sections.md` command) at `.beaver/scripts/`, regen dogfood with `npx tsx test/helpers/regen-dogfood.ts`, confirm CI green.
