---
name: kit-change-plan-shape
description: Plans touching kit-assets/ or kit-setup.ts must end with regen-dogfood; spec/backlog handoff is a separate later phase
type: decision
keywords: [kit-assets, kit-setup, regen, dogfood, golden-test, spec-handoff]
updated: 2026-11-29
---

Every plan touching `kit-assets/` or `src/scaffold/shared/kit-setup.ts` must include a regen step, `npx tsx test/helpers/regen-dogfood.ts`. Keep the spec/backlog handoff as its own later phase.

**Why:** `test/golden-dogfood.test.ts` enforces zero drift, so template edits and the rendered copies they produce cannot be in separate green phases.

**How to apply:** only dogfood changes that are NOT rendered copies can be a phase separate from template edits. The bespoke inputs that are read live (listed in `test/helpers/beaver-params.ts`) are edited by hand, not produced by regen.
