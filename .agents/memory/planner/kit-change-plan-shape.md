---
name: kit-change-plan-shape
description: Kit template/asset edits, their renderer call sites, and regen-dogfood share one phase; spec/backlog handoff is a later phase
type: decision
keywords: [kit-assets, kit-setup, regen, dogfood, golden-test, interpolate, token, atomic]
updated: 2026-12-03
---

Every plan touching `kit-assets/` or a `src/scaffold/*/templates/kit-setup.ts` must put the template edit, any renderer/call-site change, and the regen step (`npx tsx test/helpers/regen-dogfood.ts`) in the SAME phase. Keep the spec/backlog handoff as its own later phase.

**Why:**
- `test/golden-dogfood.test.ts` enforces zero drift between templates and the rendered dogfood copies.
- `interpolate()` in `src/scaffold/shared/assets.ts` throws on any leftover double-brace token in its OUTPUT. So a re-tokenized asset with an old call site (or the reverse) breaks the render/golden/snapshot tests. Token-shaped text inside a substituted param value also throws at scaffold time.

**How to apply:**
- Only new, unconsumed assets, or dogfood files that are NOT rendered copies, may land in a separate phase.
- The bespoke inputs read live (listed in `test/helpers/beaver-params.ts`) are edited by hand, not produced by regen.
- Precedent: `.beaver/plans/.archive/neutral-canonical-harness/`.
