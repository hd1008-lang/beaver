---
name: harness-term-blast-radius
description: "harness"→"kit" rename: generated output barely contains the word; risk is in beaver's own UI/code/paths (harness-assets dir lookup, package.json files, .gitattributes).
metadata:
  type: project
---

Audit 2026-11-02 (user wants "harness" renamed to "kit"): `harness-assets/` content has only 2 comment hits, so scaffolded projects are essentially unaffected. Real surface: menu text (`src/constants/index.ts` "Apply AI Harness", `src/options/*/constants` "dual-harness", "Choose an AI harness:", `src/index.ts` --ai help), identifiers (`HARNESS_ONLY`, `HarnessOnlyCore`, `buildHarnessFileMap`, `HarnessParams.harness` = host choice claude|codex|both), paths (`harness-assets/`, `src/*/harness-only/`, `harness-setup.ts`, docs `features/ai-harness|harness-only`). Breakage hotspots: `src/scaffold/shared/assets.ts` walk-up looks for literal `harness-assets`, `package.json` `files`, `.gitattributes` eol rule, snapshot test names.

**Why:** `--ai` flag and cart values aren't persisted or imported by users (bin-only package), so no public-API break — only packaging correctness.

**How to apply:** one atomic rename plan AFTER backend-fullstack lands; leave `.beaver/plans/.archive/**` and resolved backlog untouched; verify with `npm pack --dry-run` + regen-dogfood + `vitest -u`. See [[native-memory-path-mismatch]].
