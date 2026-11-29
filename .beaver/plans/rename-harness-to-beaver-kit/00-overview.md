---
plan: 0020
title: Rename "harness" to Beaver Kit / provider
status: in-progress
created: 2026-11-29
commit_boundary: per-phase
---

## Goal

A harness is the runtime around a model (Claude Code, Codex). What beaver produces is a set of
files those runtimes consume: a kit. Rename every live use of the word, in two senses:

- **kit** — beaver's own output, code, assets, UI ("Beaver Kit").
- **provider** — Claude Code / Codex.

Never run a blind search/replace: decide the sense per occurrence.

## Locked user decisions (do not re-litigate)

1. Prose/UI name "Beaver Kit"; code identifiers use `kit`.
2. Where the word means Claude Code/Codex, use "provider".
3. This plan runs FIRST: before `plans/backend-fullstack/` 04-10 and all of
   `plans/memory-per-file/`. It overrides memory-per-file decision 5 and the advisor note
   `harness-term-blast-radius.md` ("AFTER backend-fullstack lands").

## Gate 0 (human, before phase 01)

The tree holds uncommitted backend-fullstack 01-03 work. A human commits ALL of it, plus this
plan, first. No agent commits. Required state, from repo root:

```powershell
git status --porcelain                         # empty
npm run typecheck                              # exit 0
npm test                                       # 124 passed, 9 files (2026-11-29 baseline)
npx tsx test/helpers/regen-dogfood.ts --check  # 0 differing, 0 missing, 0 orphaned
npm run build; npm pack --dry-run              # note the total file count for phases 02 and 06
```

**Agents must be started with cwd = the repo root** (see Known limitation). No other session may
edit this repo until phase 02 is committed. Record the gate commit hash: it is the rollback point.

## Mapping

| Old | New | Phase |
|---|---|---|
| `HarnessParams.harness` (field, locals, call sites, tests) | `provider` | 01 |
| `aiToHarness` (5 copies) | `aiToProvider` | 01 |
| `HARNESSES` (`test/filemap-snapshots.test.ts`) | `PROVIDERS` | 01 |
| "Full dual-harness:" (4 menu constants), "full dual harness" | "Full dual-provider:", "both providers" | 01 |
| "Choose an AI harness:" | "Choose an AI provider:" | 01 |
| "harness-neutral", "harness mode", "both harnesses", "harness includes claude" | provider-neutral / provider mode / both providers / provider includes claude | 01 |
| "The harness runs this on every user prompt" | "The provider runs this on every user prompt" | 01 |
| `harness-assets/` | `kit-assets/` | 02 |
| `src/scaffold/{shared,react-vite/templates,chrome-extension/templates}/harness-setup.ts` | `kit-setup.ts` | 02 |
| `src/options/harness-only/`, `src/scaffold/harness-only/` | `kit-only/` | 02 |
| `buildHarnessFileMap`, `HarnessParams` | `buildKitFileMap`, `KitParams` | 02 |
| `getHarnessFileMap`, `get{ReactVite,ChromeExtension,Generic}HarnessFileMap` | `getKitFileMap`, `get{...}KitFileMap` | 02 |
| `HarnessOnlyCore`, `MENU_OPTIONS_LEVEL_1.HarnessOnly`, `'HARNESS_ONLY'` | `KitOnlyCore`, `.KitOnly`, `'KIT_ONLY'` | 02 |
| `HARNESS_MENU_AI`, `HARNESS_MENU_PROJECT_TYPE` | `KIT_MENU_AI`, `KIT_MENU_PROJECT_TYPE` | 02 |
| `HARNESS_PROJECT_TYPE_VALUE`, `HARNESS_MENU_AI_VALUE` | `KIT_PROJECT_TYPE_VALUE`, `KIT_MENU_AI_VALUE` | 02 |
| `flowHarnessOnly`, `scaffoldHarnessOnly` | `flowKitOnly`, `scaffoldKitOnly` | 02 |
| "Apply AI Harness" / "Add Claude Code harness to an existing project" | "Apply Beaver Kit" / "Add Beaver Kit to an existing project" | 02 |
| `--help`: "Apply AI harness to an existing project" | "Apply Beaver Kit to an existing project" (`--ai` unchanged) | 02 |
| "Applying harness to" / "AI harness applied to" / "Harness setup failed." | "Applying Beaver Kit to" / "Beaver Kit applied to" / "Beaver Kit setup failed." | 02 |
| dev `writeScope` entry `'harness-assets/'` | `'kit-assets/'` | 02 |
| `reminderTrigger` tail `harness-setup\|harness` | `kit-setup\|kit-assets\|kit-only\|beaver[- ]kit` | 02 |
| `.beaver/docs/features/ai-harness/ai-harness.spec.en.md` | `.beaver/docs/features/beaver-kit/beaver-kit.spec.en.md` | 03 |
| `.beaver/docs/features/harness-only/harness-only.spec.en.md` | `.beaver/docs/features/kit-only/kit-only.spec.en.md` | 03 |
| keywords `harnesssetup, buildharnessfilemap, harness, aiharnesssetup, dualharness, harnessscaffold` | `kitsetup, buildkitfilemap, kit, beaverkit, dualprovider, kitscaffold` | 03 |
| keywords `harnessonly, aiharness` | `kitonly, beaverkit` | 03 |
| pending phase files `06-backend-harness-adapter`, `08-fullstack-harness-adapter` | `06-backend-kit-adapter`, `08-fullstack-kit-adapter` | 04 |
| `.agents/memory/advisor/harness-shared-seam.md` | `kit-shared-seam.md` | 05 |
| `.agents/memory/advisor/harness-target-choice.md` | `provider-target-choice.md` | 05 |
| `.agents/memory/advisor/harness-root-discovery-constraint.md` | `provider-root-discovery-constraint.md` | 05 |
| `.agents/memory/advisor/harness-term-blast-radius.md` | deleted (completed advice) | 05 |

The bare word `kit` is left out of `reminderTrigger`: the regex is an unanchored, case-insensitive
grep, so it would fire on "toolkit" and "kitchen". The trigger value and writeScope change rendered
output (dogfood and snapshots). The dev writeScope default is also emitted into scaffolded projects,
where it only names a directory that does not exist there; behaviour is unchanged.

## Why these commit boundaries

- **01** (provider sense) changes no path and no exported module name; it is green by itself. After
  it, what is left in `src/`, `test/` and assets is the kit sense, so 02 is mechanical.
- **02** must be one commit, separate from 01: the asset lookup, `package.json` files,
  `.gitattributes`, imports, golden test, snapshots and rendered guard all break in any
  intermediate state.
- **03, 04, 05** touch no shipped code and follow as separate commits. 03 comes right after 02,
  because 02's rendered AGENTS.md already points at the new spec path.
- **06** writes nothing but fixes and the tracker; it is the final gate.

## Owners (checked against `.beaver/scripts/agent-guard-core.mjs`)

| Owner | Can write |
|---|---|
| dev | `src/`, `test/`, `package.json`, `.beaver/plans/`, `.beaver/backlog/`, and `harness-assets/` until regen in 02, `kit-assets/` after |
| docs-writer | `.beaver/docs/`, own memory |
| planner, advisor | own memory (planner also `.beaver/plans/`; no Bash) |
| main session / human | everything else: `README.md`, `.gitattributes`, `.claude/skills/beaver-conventions/SKILL.md`, all `git mv` |

`git mv` appears under "Main session actions", never as a checkbox (`plans/README.md` rule). It
stages moves but does not commit. Docs-writer and advisor cannot edit plan files: the main session
that dispatches them ticks their boxes.

## Known limitation

The write guard computes relative paths from the hook payload's cwd. From a subdirectory such as
`.beaver`, legitimate paths look out of scope and are denied. Do not bypass a denial; restart the
agent from the repo root. Fixing the guard is out of scope.

## Findings for the user to decide (out of scope)

- `.agents/skills/beaver-conventions` and `beaver-docs` are tracked links whose content is an
  absolute `/home/home-linux/project/2026/beaver/.claude/skills/...` path, broken on other machines;
  `beaver-memory-retro` has no Codex twin. `.agents/**` is outside the regen set, so no test notices.

## Non-goals

- `.beaver/plans/.archive/**`, resolved backlog (0001-0008, 0011-0020), done phase files
  (backend-fullstack 01-03): history, untouched.
- The `--ai` flag; "Choose an AI setup" prompts; any behaviour change; merging the `aiToProvider` copies.
- `.github/workflows/ci.yml` stale script paths (memory-per-file already files this).

## Compatibility

Bin-only package (`bin` and `main`, no `exports`/types), cart values are never persisted, and
`--ai` is unchanged, so no public API break is expected. Version recommendation only, a human
decides: patch 2.0.5 if released alone (leaves 2.1.0 for memory-per-file). No phase bumps it.

## Ordered phases

| # | Phase | Status | Steps | Updated |
|---|---|---|---|---|
| 01 | provider-sense | done | 7/7 | 2026-11-29 |
| 02 | kit-code-assets-tests | pending | 0/10 | 2026-11-29 |
| 03 | docs-and-readme | pending | 0/6 | 2026-11-29 |
| 04 | pending-plans-and-backlog | pending | 0/6 | 2026-11-29 |
| 05 | agent-memory | pending | 0/4 | 2026-11-29 |
| 06 | final-verification | pending | 0/6 | 2026-11-29 |
