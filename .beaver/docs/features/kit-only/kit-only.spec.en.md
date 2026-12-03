---
title: Apply Beaver Kit to Existing Project — Feature Spec
feature: kit-only
flow: scaffold
layer: _cross
status: active
lang: en
related: [features/beaver-kit/beaver-kit.spec.en.md]
keywords: [kitonly, beaverkit, existingproject, skeletontemplate, --ai, noscaffold, rerun]
updated: 2026-12-03
---

# Apply Beaver Kit to Existing Project — Feature Spec

## Context

Users may want to add Beaver Kit (`.claude/`, `CLAUDE.md`, `AGENTS.md`, `.beaver/`) to an **existing** project without scaffolding full source code. Previously, the CLI was scaffolding-first only: you'd use beaver to generate a new project with optional kit, but not to augment a hand-written or legacy codebase.

## Root Cause / Key Finding

The original scaffold system generated source code *and* kit together, tied to cart selections (React + Vite libraries, Next.js options, etc.). Decoupling kit generation from source scaffolding requires:
- A new top-level menu entry (`KIT_ONLY`)
- A minimal flow (target directory, project name, project type only — no library/testing questions)
- A separate skeleton system that generates kit templates without cart complexity
- A `--ai` CLI flag for fast access

## Solution / Pattern

### Menu Entry
- New top-level option in `MENU_OPTIONS_LEVEL_1`: `KIT_ONLY` (display name "Apply Beaver Kit")
- Appears alongside "React + Vite", "Next.js", etc. in `src/constants/index.ts`
- Value: `KIT_ONLY` (uppercase, matching other project-type enum values)

### Flow (`flowKitOnly`)
Entry point: `src/options/kit-only/index.ts`. Sequence:

1. **Target Directory**: prompt user for existing directory path (default `.`); validate it EXISTS (`dirExists()`)
2. **Project Name**: suggest default (last path segment of directory), allow override; validate format `[a-zA-Z0-9_-]+`
3. **Project Type**: select from `KIT_MENU_PROJECT_TYPE` (REACT_VITE | CHROME_EXTENSION | BACKEND | FULLSTACK | GENERIC; BACKEND is displayed as "Backend API", FULLSTACK as "Fullstack")
4. **Product description**: `Describe your project (one line):`; required, non-empty. Rendered as the first line of AGENTS.md's `## Project Overview`.
5. **Scaffold**: call `scaffoldKitOnly(cart)` with `KitOnlyCore` object

There is no AI question. The flow always emits the full kit.

### Skeleton Templates
Unlike full scaffold (which selects libraries per cart field), kit-only uses **skeleton templates** — fixed, minimal kit layouts keyed by project type:

- **react-vite-skeleton.ts**: `getReactViteKitFileMap(cart)` — assumes FSD layout, no library-specific content
- **backend-skeleton.ts**: `getBackendSkeletonKitFileMap(cart)` — language-neutral, because the flow asks no language. Its dev write scope is the union of the Node and Go layouts. It never includes `scripts/`, `.env` or `data/`. It emits no test-writer, since the flow has no testing question. The slug comes from `backendSlug`.
- **fullstack-skeleton.ts**: `getFullstackSkeletonKitFileMap(cart)` — for an existing repo with `web/` and `server/`. Language-neutral, because the flow asks no language. Its dev write scope starts with `web/`, then `server/`, `data/`, `Dockerfile`, `docker-compose.yml`, `package.json`, `.github/`, `backlog/`, `plans/`; never `scripts/` or `.env`. It emits no test-writer. Its AGENTS.md sections tell the user to run `claude /init` and state that `web/` and `server/` must never import from each other. The seed doc is a stub API contract spec (`docs/features/api/api.spec.en.md`). The slug comes from `backendSlug`.
- **chrome-extension-skeleton.ts**: `getChromeExtensionKitFileMap(cart)` — chrome-specific CLAUDE.md and skills
- **generic-skeleton.ts**: `getGenericKitFileMap(cart)` — minimal kit with prompt to run `claude /init`

Each skeleton returns a `FileMap` (same type as full scaffold); orchestrator writes files via `writeProjectFile()`.

### Orchestrator (`src/scaffold/kit-only/index.ts`)

```
scaffoldKitOnly(cart: Cart)
  1. Validate target directory exists (fail if not)
  2. Pick skeleton template by cart.projectType
  3. Get FileMap from skeleton
  4. Show spinner: "Applying Beaver Kit to <projectName>..."
  5. Write all files via writeProjectFile(), which overwrites existing files. Exception on rerun: each `.agents/memory/<agent>/MEMORY.md` is created only when missing (atomic 'wx'; only EEXIST is ignored, so an empty file counts as existing); other errors go to the normal error handling
  6. Show success + next steps (e.g., "Run: cd <dir> && claude /init")
  7. On error: show failure message, exit(1) — DO NOT cleanup (existing project)
```

Key difference from full scaffold: **no cleanup on error**. We don't delete files from an existing project on partial writes.

### `--ai` CLI Flag
In `src/index.ts`:
- If `process.argv.includes('--ai')`, skip main menu and call `flowKitOnly()` directly
- Used like: `beaver --ai` to jump straight into kit setup

## Key Decisions

1. **No library selection** — Kit-only asks 4 questions (directory, name, project type, description), not 8+ like full scaffold. It asks no AI question: the kit is always emitted. This is intentional: we assume the user already has an existing codebase with its own choices. Generic skeletons provide starter CLAUDE.md + kit shape; users customize via `claude /init` or manual edits.

2. **Five project types, not unlimited** — REACT_VITE, CHROME_EXTENSION, BACKEND, FULLSTACK, GENERIC. BACKEND and FULLSTACK cover Node and Go alike, because the flow never asks the language, so their skeletons stay language-neutral. We don't generate bespoke kits for every possible framework. GENERIC scaffolds a minimal kit and tells the user to run `claude /init` for detailed help.

3. **No validation of existing project structure** — We don't check "is this really a React project?" or "does package.json exist?". We trust the user knows what they're adding to. Validators would be tight-coupling to specific frameworks.

4. **No cleanup on error** — Unlike full scaffold (which deletes a partial directory on failure), partial file writes are left as-is. The worst case is a user manually removes .claude/ or CLAUDE.md; much safer than us deleting their work.

5. **Skeleton templates, not cart branching** — Skeleton functions return fixed `FileMap` objects. They don't branch on cart.router or cart.zustand like full templates do. This keeps the kit generic and compatible with *any* existing project structure.

6. **`--ai` shortcut** — Bypasses the main menu entirely. Intended for fast access and scripting (e.g., CI/CD automation). Without it, user sees full menu.

7. **Rerun keeps agent memory** — Rerunning kit-only on a project that already has memory overwrites every kit file except `.agents/memory/<agent>/MEMORY.md`, which is created only when missing, so an existing index (legacy or per-file) is never reset. Nothing is deleted: a rerun never removes an existing `.codex/` or `.agents/skills/` (left by a pre-3.0.0 kit). Covered by `test/kit-only-rerun.test.ts`, which checks that a pre-existing `.codex/hooks.json` and `.agents/skills/` file survive.

## Related Files
- src/constants/index.ts — `KIT_ONLY` in `MENU_OPTIONS_LEVEL_1`
- src/types/index.ts — `KitOnlyCore` interface, `KIT_PROJECT_TYPE_VALUE` type
- src/index.ts — `--ai` flag handling
- src/options/kit-only/constants/index.ts — `KIT_MENU_PROJECT_TYPE` options
- src/options/kit-only/index.ts — `flowKitOnly()` orchestrator
- src/scaffold/kit-only/index.ts — scaffold orchestrator
- src/scaffold/kit-only/templates/react-vite-skeleton.ts — React + Vite kit skeleton
- src/scaffold/kit-only/templates/backend-skeleton.ts — Backend API kit skeleton (Node or Go)
- src/scaffold/kit-only/templates/fullstack-skeleton.ts — Fullstack kit skeleton (web/ + server/)
- src/scaffold/kit-only/templates/chrome-extension-skeleton.ts — Chrome extension kit skeleton
- src/scaffold/kit-only/templates/generic-skeleton.ts — Generic/minimal kit skeleton
- .beaver/docs/features/beaver-kit/beaver-kit.spec.en.md — shared kit generation patterns (vendor-neutral canonical architecture)
