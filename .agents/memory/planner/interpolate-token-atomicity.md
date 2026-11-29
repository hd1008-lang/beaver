---
name: interpolate-token-atomicity
description: interpolate() throws on leftover tokens in its OUTPUT; asset token changes and renderer changes must share one phase
type: gotcha
keywords: [interpolate, token, kit-assets, renderer, phase-split, atomic]
updated: 2026-11-29
---

Asset token changes (`kit-assets/`) and their renderer/call-site changes must land in the same phase.

**Why:** `interpolate()` in `src/scaffold/shared/assets.ts` throws on any leftover double-brace token, so a re-tokenized asset with an old call site (or vice versa) breaks the render/golden/snapshot tests. It checks the RESULT, so token-shaped text inside a substituted param value also throws at scaffold time.

**How to apply:** never split "author canonical asset" and "renderer change" into separate green phases; only new, unconsumed assets can be authored ahead. See `.beaver/plans/.archive/neutral-canonical-harness/`.
