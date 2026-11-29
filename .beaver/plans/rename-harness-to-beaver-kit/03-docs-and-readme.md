---
phase: 03
title: Feature specs, INDEX.md and README
status: pending
depends_on: [02]
---

## Goal

The knowledge base and README use Beaver Kit / provider and all links resolve.

**Owner:** docs-writer for `.beaver/docs/`; main session for moves, `README.md` and ticking these boxes.
**Files:** `.beaver/docs/**`, `README.md`.

## Main session actions (before the steps)

```
git mv .beaver/docs/features/ai-harness .beaver/docs/features/beaver-kit
git mv .beaver/docs/features/beaver-kit/ai-harness.spec.en.md .beaver/docs/features/beaver-kit/beaver-kit.spec.en.md
git mv .beaver/docs/features/harness-only .beaver/docs/features/kit-only
git mv .beaver/docs/features/kit-only/harness-only.spec.en.md .beaver/docs/features/kit-only/kit-only.spec.en.md
```

## Steps

- [ ] docs-writer: `beaver-kit.spec.en.md`: title "Beaver Kit Generation", `feature: beaver-kit`, `related`, keywords, body, "Harness Choice Option" -> "Provider Choice Option", "Claude/Codex Harness Output" -> "Claude/Codex Provider Output", code block `provider:` and `KitParams`, source paths, `updated`. Both senses occur; line 33 "agent harnesses in general" becomes "agent providers in general".
- [ ] docs-writer: `kit-only.spec.en.md`: title "Apply Beaver Kit to Existing Project", `feature: kit-only`, `related`, keywords, identifiers, paths, `updated`.
- [ ] docs-writer: `.beaver/docs/architecture/agent-workflow.en.md`, `features/react-vite/react-vite.spec.en.md`, `features/security-hardening/security-hardening.spec.en.md`: `related`, body (two harnesses -> two providers), paths, `updated`.
- [ ] docs-writer: run `node .beaver/scripts/build-docs-index.mjs` from the repo root (never hand-edit INDEX.md).
- [ ] main session: `README.md`: lines 5, 64, 104, 235, 237, 253, 255, 310, 311, 323-324, 330, 347, 365, 367-368, 417-424, including headings. Fix any in-page anchor to the renamed headings.
- [ ] Run the Verify commands.

## Verify

- `node .beaver/scripts/lint-docs-frontmatter.mjs` -> "docs:lint passed." (this also checks every `related` path).
- `git grep -niI harness -- .beaver/docs README.md` -> no output, except archive slugs if a spec cites one.
- `git grep -nE 'ai-harness|harness-only' -- .beaver/docs README.md AGENTS.md` -> no output.
- `Test-Path .beaver/docs/features/beaver-kit/beaver-kit.spec.en.md` -> True.
- `git diff --stat -- .beaver/docs/INDEX.md` -> changed; its header still says 6 files.
- `npm test` -> 124 passed (docs are outside the regen set, so nothing should move).

## Notes / risks

- `_docs-shared.mjs` has enums for flow/layer/status/lang only. `feature` is free text: no schema change needed.
- This is a rename, not a rewrite. Any factual spec error found on the way becomes a backlog entry.
- On Windows the generated INDEX.md uses backslash paths, as today.
- Rollback before commit (human): `git restore --staged --worktree .beaver/docs README.md`, remove leftover new folders. After commit: `git revert <hash>`.
- Suggested commit: `docs: rename harness specs to beaver-kit / kit-only`.
