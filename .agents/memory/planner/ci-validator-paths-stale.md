---
name: ci-validator-paths-stale
description: ci.yml still calls node scripts/*.mjs; scripts live in .beaver/scripts/, so do not cite CI as validator enforcement
type: gotcha
keywords: [ci, github-actions, validator, scripts, verify]
updated: 2026-11-29
---

`.github/workflows/ci.yml` calls `node scripts/validate-plans.mjs`, `validate-structure.mjs` and `lint-docs-frontmatter.mjs`, but these live in `.beaver/scripts/` since plan 0017.

**How to apply:** do not cite CI as enforcement for validator rules until that is fixed (backlog entry to be filed from `memory-per-file` 00-overview, "First-touch dev tasks"). Always cite `.beaver/scripts/` paths in Verify sections. Delete this entry once `ci.yml` is fixed.
