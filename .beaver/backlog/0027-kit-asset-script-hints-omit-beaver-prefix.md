---
id: "0027"
title: "Kit assets and older adapters use bare scripts/, docs/, backlog/ paths but scaffolds emit under .beaver/"
status: resolved
source: plans/backend-fullstack/06-backend-kit-adapter.md
severity: medium
created: 2026-11-29
---

## Symptom

Every scaffold (react-vite, chrome-extension, backend, `beaver --ai` skeletons) passes `baseDir: '.beaver'` to `buildKitFileMap`, so the scripts are emitted at `.beaver/scripts/`. Several static kit assets still hard-code the bare `scripts/` path (no `{{scriptsDir}}` token is passed to them), so the emitted text points at files that do not exist. Verified by rendering `getBackendFileMap` (Node, JWT, STANDARD, `ai: 'CLAUDE'`) and grepping the output (2026-11-29); the same assets are shared by every project type. Affected assets and their emitted locations:

- `kit-assets/skills/docs/SKILL.md:26` -> `.claude/skills/<slug>-docs/SKILL.md:26` (`node scripts/build-docs-index.mjs && node scripts/lint-docs-frontmatter.mjs`), the instruction the docs skill gives agents.
- `kit-assets/docs/README.md:26-27` -> `.beaver/docs/README.md` (`node scripts/build-docs-index.mjs`, `node scripts/lint-docs-frontmatter.mjs`).
- `kit-assets/docs/INDEX.md:3-4` -> `.beaver/docs/INDEX.md` (header says `scripts/build-docs-index.mjs`, `node scripts/build-docs-index.mjs`).
- `kit-assets/scripts/build-docs-index.mjs:2` and `:62` (line 62 is the header the script writes into every regenerated `INDEX.md`, so the wrong path survives regeneration).
- Header comments `// Run via: node scripts/<name>.mjs` in `kit-assets/scripts/build-memory-index.mjs:3`, `lint-docs-frontmatter.mjs:2`, `validate-structure.mjs:4`, `validate-plans.mjs:2`.

The plans README, memory-retro skill and `settings.json` receive `scriptsDir` and are fine for scripts. (Correction: an earlier version of this entry also called `AGENTS.md` and the agent files fine; that was wrong for the knowledge-base paths below.)

### Same problem for bare `docs/` and `backlog/` paths

The kit emits the knowledge base under `.beaver/docs/`, `.beaver/backlog/`, `.beaver/plans/`, but static assets and older adapters still say bare `docs/...` and `backlog/...`. Found by grepping `kit-assets/` and the adapters (2026-11-29); `{{docsDir}}` / `{{backlogDir}}` tokens exist and are used elsewhere in the same files. Exact locations:

- Docs skill `kit-assets/skills/docs/SKILL.md`: `:3` (description), `:10` (`docs/INDEX.md`), `:13`, `:14` (`grep ... docs/`), `:21` (`docs/_template.md`, `docs/README.md`), `:22` (`docs/features/`).
- Park rule in the shared AGENTS asset `kit-assets/AGENTS.md:25` (`backlog/<id>`), and the plain-text copies of that Park rule in every dev agent: `src/scaffold/react-vite/templates/kit-setup.ts:378`, `src/scaffold/chrome-extension/templates/kit-setup.ts:274`, `src/scaffold/kit-only/templates/react-vite-skeleton.ts:79`, `chrome-extension-skeleton.ts:79`, `generic-skeleton.ts:60`, and the new `src/scaffold/backend/templates/kit-setup.ts` and `src/scaffold/kit-only/templates/backend-skeleton.ts` (kept byte-identical to the shared copy on purpose; fixing them means changing the copy everywhere at once).
- Other kit assets: `kit-assets/.claude/agents/docs-writer.md:3` (`maintains docs/`), `kit-assets/.claude/agents/scout.md:3`, `kit-assets/.claude/agents/planner.md:57,61,71` (`backlog/<id>`, `backlog/<NNNN>-<slug>.md`), `kit-assets/plans/README.md:5,54,86`, `kit-assets/backlog/README.md:1,5,7,21,22,31` (self-references; lower value), `kit-assets/skills/memory-retro/SKILL.md:3,8,15`.
- react-vite adapter `src/scaffold/react-vite/templates/kit-setup.ts`: `:70`, `:199` (routing row), `:299`, `:328`, `:363`, `:384`, `:401`, `:415`.
- chrome-extension adapter `src/scaffold/chrome-extension/templates/kit-setup.ts`: `:68`, `:144` (routing row), `:238`, `:259`, `:280`.
- Older skeletons: `src/scaffold/kit-only/templates/react-vite-skeleton.ts:32,37,85`, `chrome-extension-skeleton.ts:32,37,85`, `generic-skeleton.ts:25,30,65`.

The backend adapter and backend skeleton were fixed in phase 06 for `docs/` (they use a `docsDir` constant from `baseDir`); their Park rule copy and the shared assets are not.

## Tried

Nothing; found while writing the backend kit adapter (phase 06) and deliberately not fixed there: it edits `kit-assets/`, which changes every project type's render, the dogfood copies and several snapshots.

## Why parked

Out of scope for phase 06 (backend adapter only, `kit-assets/` is off limits there) and it perturbs beaver's own dogfood kit (`regen-dogfood`), so it needs its own change with snapshot updates.

## Suggested direction

Pass `scriptsDir` to `skills/docs/SKILL.md` and `docs/README.md` in `buildKitFileMap` (and add `{{scriptsDir}}` in those assets; per the `kit-asset-tokens-need-interpolate-param` memory entry, any new token needs the interpolate param). For `docs/INDEX.md` and the script header comments either interpolate too (`build-docs-index.mjs` already goes through no interpolate call, so add one) or reword them path-neutrally (for example "run the build-docs-index script"). Do the same with `{{docsDir}}` / `{{backlogDir}}` for the docs skill, the Park rule (one shared copy, then reuse it in all dev agents), the adapters and skeletons listed above. Then regen dogfood, update snapshots, and add a test asserting no emitted file contains `node scripts/` or a bare `docs/` / `backlog/` path when `baseDir` is `.beaver`.

## Resolution (2026-11-29)

Every knowledge-base path in kit text now goes through the existing `docsDir`, `plansDir`, `backlogDir` and `scriptsDir` tokens (`kbDirTokens` in `buildKitFileMap`), so it is correct for any `baseDir` including `''`.

- Assets: AGENTS.md Park rule, docs skill, memory-retro skill, docs-writer/planner/scout agents, plans/backlog/docs READMEs, docs `INDEX.md` seed and `_template.md`, and `docs-first-reminder.sh` (message and comment, missed by this entry) are interpolated. Static script header comments were reworded path-neutrally. `build-docs-index.mjs` writes the INDEX header from a new `SCRIPTS_DIR` constant in `_docs-shared.mjs`; the lint and validate-plans messages use `DOCS_DIR`, `PLANS_DIR`, `BACKLOG_DIR` (logic unchanged).
- Adapters and skeletons (react-vite, chrome-extension, backend, the four `--ai` skeletons): bare `docs/` and `backlog/` replaced by `docsDir` and `backlogDir` constants; the Park rule copy is identical in all of them. Seed `relativePath` values and `writeScope` arrays are untouched.
- "Traces to" lines in the generated test specs (react-vite, backend Node) point at `.beaver/docs/features/...` when the kit is on and are dropped when it is off.
- New `test/kit-paths.test.ts` renders every project type, the `--ai` types and the dogfood kit and checks bare paths, `.beaver/` paths, `node` commands, a `baseDir: ''` render, the reminder text and a real `build-docs-index.mjs` run.
- The bespoke dogfood inputs (`.claude/agents/dev.md`, `.claude/skills/beaver-conventions/SKILL.md`) and `.beaver/docs/INDEX.md` were corrected by hand afterwards; the dogfood render is covered by the same tests with no exemption.
