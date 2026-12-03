---
name: kit-shared-seam
description: New kit targets plug into buildKitFileMap; do not fork it, add a provider axis, or extract it to a package prematurely
type: decision
keywords: [kit, buildkitfilemap, kitparams, ai-enum, seam]
updated: 2026-11-29
---

The kit has one seam between shared and per-type code: `buildKitFileMap(params: KitParams)` in
`src/scaffold/shared/kit-setup.ts` (see the beaver-kit spec, "Kit Architecture"). Callers:
`src/scaffold/{react-vite,chrome-extension}/templates/kit-setup.ts` and the three skeletons in
`src/scaffold/kit-only/templates/`. Each passes in its project sections, conventions skill and
dev agent.

The kit is Claude-only: one unconditional file list, plus the test-writer files when
`params.testing` is set. Whether a kit is wanted rides the existing `ai` enum
(`REACT_MENU_AI`, `CHROME_MENU_AI`, `BACKEND_MENU_AI`: `NOT_USING` or `CLAUDE`).
- react-vite and chrome-extension layouts skip the kit when `cart.ai === 'NOT_USING'`.
- Fullstack reuses `BACKEND_MENU_AI`. Nothing under `src/scaffold/backend/` calls
  `buildKitFileMap` yet.
- kit-only has no `ai` field and no AI question; it always emits the kit.
- `agent-guard-core.mjs` stays a separate file from the adapter `agent-guard.mjs`:
  `test/agent-guard-core.test.ts` imports it directly, and a pre-3.0.0 project may still hold
  old guard scripts that import it. Do not merge the two.
- `command-guard-core.mjs` and its adapter `command-guard.mjs` are split too: tests run the core
  in-process, and the adapter blocks (exit 2) when the core is missing or throws. Do not merge
  the two, nor the two cores (write-scope ACL and shell commands are separate concerns).

**Why:** forking the builder or duplicating the choice axis makes copies drift.

**How to apply:** for a new target, recommend a new `buildKitFileMap` caller that adapts only
the project sections, conventions skill, dev agent (with its verify loop) and flow/layer enums.
Do not extract the shared code to a monorepo package until a consumer exists that is not a
beaver scaffold target (AGENTS.md "Simplicity First"). Extraction stays a cheap deferred move.
