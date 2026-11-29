---
name: kit-shared-seam
description: New kit targets or providers plug into buildKitFileMap; do not fork it, add a cart field, or extract it to a package prematurely
type: decision
keywords: [kit, buildkitfilemap, kitparams, provider, ai-enum, seam]
updated: 2026-11-29
---

The kit has one seam between shared and per-type code: `buildKitFileMap(params: KitParams)` in
`src/scaffold/shared/kit-setup.ts` (see the beaver-kit spec, "Kit Architecture"). Callers:
`src/scaffold/{react-vite,chrome-extension}/templates/kit-setup.ts` and the three skeletons in
`src/scaffold/kit-only/templates/`. Each passes in its project sections, conventions skill and
dev agent.

Provider choice rides the existing `ai` enum (`REACT_MENU_AI`, `CHROME_MENU_AI`,
`BACKEND_MENU_AI`, `KIT_MENU_AI`); it is not a separate cart field. Single-select, matching
every other option; multi-select was rejected.
- react-vite and chrome-extension layouts skip the kit when `cart.ai === 'NOT_USING'`;
  `KIT_MENU_AI` has no such value.
- `aiToProvider` is copied in all five callers and maps anything other than `CODEX` / `BOTH`
  to `claude`.
- `buildKitFileMap` buckets files into shared / claudeOnly / codexOnly. `agent-guard-core.mjs`
  is shared: both adapters import it, so never gate it per provider.

**Why:** forking the builder or duplicating the choice axis makes copies drift.

**How to apply:** for a new target, recommend a new `buildKitFileMap` caller that adapts only
the project sections, conventions skill, dev agent (with its verify loop) and flow/layer enums.
Do not extract the shared code to a monorepo package until a consumer exists that is not a
beaver scaffold target (AGENTS.md "Simplicity First"). Extraction stays a cheap deferred move.
