---
title: Beaver Kit Generation — Feature Spec
feature: beaver-kit
flow: templates
layer: scaffold
status: active
lang: en
related: [architecture/agent-workflow.en.md, features/kit-only/kit-only.spec.en.md]
keywords: [agentsmd, kitsetup, buildkitfilemap, adapter, vendorneutral, kit, beaverkit, agents, agentregistry, skills, backlog, parkrule, plans, validator, productdescription, kitscaffold, basedir, rootdiscovery, beaverfolder, knowledgebase, memoryfirst, memoryindex, go, fiber, fullstack]
updated: 2026-12-03
---

# Beaver Kit Generation — Feature Spec

## Context
Scaffolded projects ship with an optional Beaver Kit (menu "Choose an AI setup"). The kit is emitted by react-vite, chrome-extension, backend (Node and Go) and fullstack when that menu is set to Claude. It is also applied to existing projects through "Apply Beaver Kit" (kit-only), which always emits it. Backend Node and Go ask the same AI question and product description, and Node emits the kit through `getBackendKitFileMap` (`src/scaffold/backend/templates/kit-setup.ts`), which `getBackendFileMap` (`backend-map.ts`) calls when `cart.ai !== 'NOT_USING'`. Backend Go (Fiber v3) emits the kit the same way: `getBackendKitFileMap` dispatches `GO_FIBER` to `goKitParts` in `src/scaffold/backend/templates/kit-go.ts`. Fullstack (`web/` + `server/`) emits exactly one kit, at the project root, through `getFullstackKitFileMap` (`src/scaffold/fullstack/templates/kit-setup.ts`), which `getFullstackFileMap` (`fullstack-map.ts`) calls when `cart.ai !== 'NOT_USING'`. Both halves are built with `ai: 'NOT_USING'`, so no kit file appears under `web/` or `server/`.

The kit scaffolds a full agent workflow including docs (long-lived WHAT), plans (HOW/when phases), and backlog (deferred work), plus all supporting tooling and agent definitions. `AGENTS.md` is the canonical, vendor-neutral entry point; the `CLAUDE.md` adapter imports it for Claude Code.

Claude Code auto-discovers kit metadata at the repository root only. Certain paths (`.claude/`, `AGENTS.md`, `CLAUDE.md`) must remain at root because they are immovable tool-discovery paths. `.agents/` also stays at root, but it is not a discovery path: its location is hardcoded in `_docs-shared.mjs` (MEMORY_DIR), `agent-guard-core.mjs`, `audit-log.mjs` and the kit-only writer, and moving it would strand memory in existing projects. Knowledge-base paths (`plans/`, `docs/`, `backlog/`, `scripts/`) are movable via the `{{baseDir}}` token — beaver's dogfood places them under `.beaver/` for a cleaner root, and scaffolded projects do the same (baseDir='.beaver') by default.

## Root Cause / Key Finding
The kit was originally react-vite-only and leaked unselected options (Zustand in the BPR diagram, an always-present test-writer agent, routing/state docs enums) into generated files — noisy context for the downstream agent.

The scaffolded agent workflow had no story-level planning or blocker-tracking. When agents hit problems during execution, they would retry indefinitely instead of parking the work and moving on — a token-wasting anti-pattern with no central home for deferred work.

Prior kit design treated CLAUDE.md as the canonical entry point — a Claude-centric bias at odds with vendor neutrality.

## Solution / Pattern

### Root-Discovery Constraint (Immovable Paths)

Tool providers (Claude Code, and agent providers in general) auto-discover kit metadata at the **repository root only**. These paths **must always stay at root** and cannot be moved, nested, or prefixed:

- **Claude Code auto-discovery:** reads `CLAUDE.md`, `.claude/settings.json`, `.claude/agents/`, `.claude/skills/`, `.claude/scripts/` from root
- **Agent memory (hardcoded, not discovered):** `.agents/memory/` stays at root and is never baseDir-prefixed, because its path is hardcoded in the scripts named in Context. Moving it would strand memory in existing projects.

The discovery paths are **tool-level requirements**, not configurable. Moving them breaks agent initialization and skill resolution. `.agents/` must stay at root for the storage reason above. This constraint applies universally — to beaver itself and every scaffolded project that uses the kit.

**Scaffold behavior:** Both beaver and scaffolded projects (via `baseDir = '.beaver'`) emit `.claude/`, `.agents/`, `AGENTS.md`, and `CLAUDE.md` at the repository root. The `{{baseDir}}` token **never** prefixes these paths.

### Knowledge-Base Folder Structure (Movable via baseDir)

The kit maintains a **knowledge-base layer** of project-internal documentation and workflow artifacts. Unlike tool-discovery paths, these can be relocated:

- **Beaver's dogfood** (this repo): `{{baseDir}} = '.beaver'` → knowledge-base at `.beaver/plans/`, `.beaver/docs/`, `.beaver/backlog/`, `.beaver/scripts/`
- **Scaffolded projects:** `{{baseDir}} = '.beaver'` (default) → knowledge-base at `.beaver/plans/`, `.beaver/docs/`, `.beaver/backlog/`, `.beaver/scripts/`, same as beaver

The `{{baseDir}}` token is **selective** — it prefixes only knowledge-base path references in rendered files. Tool-discovery paths and `.agents/` remain bare. All kit text uses the `docsDir`, `plansDir`, `backlogDir` and `scriptsDir` tokens (asset) or the matching constants (adapters); `test/kit-paths.test.ts` fails on a bare path, or on a `.beaver/` path that does not exist in the render (backlog/0027).

**Rationale for baseDir:**
1. **Cleaner root:** both beaver and scaffolded projects hide knowledge-base under `.beaver/`, keeping product code (src/, test/, npm scripts) at the top level
2. **Consistent convention:** scaffolded projects adopt the same `.beaver/` convention as beaver itself (same as `.next/`, `.vite/`, `.cache/` in other frameworks)
3. **Single kit codebase:** one rendering engine (`buildKitFileMap`) emits at the same paths for both beaver and scaffolded projects via token substitution — no code duplication
4. **Future flexibility:** teams and other CLI tools can adopt the `.beaver/` convention without modifying beaver's rendering logic

### Kit Architecture (Vendor-Neutral Canonical)

**AGENTS.md is the canonical document** emitted with every kit, holding:
- Behavioral guidelines (Think Before Coding, Simplicity First, Surgical Changes, Goal-Driven Execution)
- Project Overview (`productDescription` + per-type stack/conventions sections)
- Agent Routing table
- PARK RULE, MEMORY LIFECYCLE, DOCS-FIRST rules
- Provider Adapters section (static text in the asset, lists where Claude Code finds its files; see Decision 3 below)

**CLAUDE.md is a thin adapter** emitted with every kit, containing:
- `@AGENTS.md` import directive (first line: Claude Code does not read AGENTS.md natively — see Issue anthropics/claude-code#34235, decided 2026-07-05)
- Claude-only content: `.claude/skills/` references, `.claude/settings.json` and hook notes

**Shared pieces** (docs tooling, settings.json, docs skill, docs-writer agent, memory seeds, backlog, plans scaffolding) live in `src/scaffold/shared/kit-setup.ts` as `buildKitFileMap(params: KitParams)`.

Each project type renders its own conventions skill, dev agent, and project-specific sections, passing them in via `KitParams.projectSections` and `KitParams.extraRoutingRows`.

Everything is strictly cart-conditional: flow/layer enums, reminder trigger, key patterns, naming rows, and the test-writer agent (emitted only when `params.testing` is set — react-vite with a test framework chosen, and backend Node or fullstack Node with testing STANDARD; never for chrome-extension, backend Go, fullstack Go, or any `--ai` skeleton).

The shared file map always emits five core agents: `dev`, `docs-writer`, `planner`, `advisor` (read-only brainstorming/trade-off analysis), and `scout` (read-only cheap factual lookup). `advisor` carries project memory (`.agents/memory/advisor/`); `scout` is stateless (no memory seed).

Agent models: dev = sonnet, docs-writer = haiku, planner = inherit, advisor = opus, scout = haiku, test-writer = haiku.

Read-only agents are constrained by their `tools:` allowlist (advisor/scout have no `Write`/`Edit`). `planner` needs `Write`/`Edit` to author plans, so a path allowlist alone can't bound it — it is double-guarded: (a) a `tools:` allowlist with no `Bash`, and (b) a `PreToolUse` hook (`.claude/scripts/agent-guard.mjs`, matcher `Write|Edit|MultiEdit`) that hard-denies a write by any agent in `WRITE_SCOPES` when the target is outside its prefixed `writeScope` and `.agents/memory/<agent>/`. The hook is general, not planner-specific; for planner the prefixed scope is `.beaver/plans/`. This stops the "planner drifts into coding" failure mode that prose rules alone can't prevent.

### Product Description Field
Each flow asks `Describe your project (one line):` (`src/options/{react-vite,chrome-extension,backend,fullstack,kit-only}/index.ts`). Empty input is rejected with "Description cannot be empty". This **required** field captures a one-line product summary and is rendered into the scaffolded `AGENTS.md` file's `## Project Overview` section as the opening sentence.

**Behavior:**
- Capture: asked in each flow's menu. There is no "Enable Beaver Kit" choice. The kit is chosen in the "Choose an AI setup" menu (values `NOT_USING`, `CLAUDE`). react-vite, chrome-extension, backend and fullstack ask the description only when that choice is not "Not Using". kit-only asks no AI question at all: it always asks the description and always emits the kit.
- Render: In the generated AGENTS.md, the `## Project Overview` section begins with the product description on its first line, followed by the project architecture/stack details.
- Example: User enters "B2B invoicing dashboard for SMEs" → `## Project Overview` opens with "B2B invoicing dashboard for SMEs" followed by the technology summary.
- Applies to: All project types where Beaver Kit is offered (react-vite, chrome-extension, backend, fullstack, kit-only skeletons, and future project types).
- Purpose: Agents (advisor, dev, docs-writer, planner) read this to quickly understand the project's domain and purpose when onboarding.

**Scope:** The field is part of `KitParams` (required string, non-empty). If not provided, the kit prompt re-asks until a non-empty string is supplied.

### Agent Registry (Data-Driven Agent Definition)
Agents are defined declaratively in a single source-of-truth table (`AGENTS` at the top of `src/scaffold/shared/kit-setup.ts`), with the MINIMAL schema:

| Field | Type | Description |
|---|---|---|
| `name` | string | Agent identifier (e.g., `dev`, `advisor`) |
| `model` | string | Model choice: `sonnet`, `haiku`, `opus`, or `inherit` |
| `writeScope` | string[] | Path prefixes the agent may write (e.g., `["src/", "package.json"]`). Empty = read-only; `.agents/memory/<name>/` is always implicitly allowed and covers every entry file under it |
| `memory` | boolean | Whether to seed the agent's memory dir with an empty generated `MEMORY.md` index on first run; facts are `<slug>.md` files beside it |

**Derived invariants** (enforced mechanically, NOT re-declared):
- **Read-only constraint**: if `writeScope` is empty, the agent's emitted `tools:` list must NOT include `Write` or `Edit` — violations are flagged by a runtime validator.
- **Unique ownership**: no two agents may have the same PRIMARY owned directory (`writeScope[0]` — e.g., two agents can't both lead with `plans/`). Secondary overlap is allowed: `dev`'s scope includes `plans/` (decided 2026-07-05, backlog/0014) so it can update phase status/checkboxes/Resolution while executing, but `planner` remains the primary owner of `plans/`.
- **Path guarding**: the `agent-guard.mjs` hook becomes a GENERAL guard parameterized from the registry, denying writes outside each agent's `writeScope` and `.agents/memory/<name>/`. `checkWritePermission` in `kit-assets/scripts/agent-guard-core.mjs` judges a path in this order: it resolves `\`, `.`, `..` and duplicate slashes first and makes the path project-relative. It denies anything outside the root, drive-relative (`C:src`) and UNC paths, and a raw segment of the file path that contains `:` or ends in a dot or space (also on Linux and macOS). The own-memory allowance uses the same resolved path. Scope entries match by PREFIX, so `package.json` also covers `package.json.bak`. Symlinks are not resolved. See backlog/0028 (resolved).
- **Hard boundary ⇔ no Bash**: the guard only matches `Write|Edit|MultiEdit` tool calls — Bash file operations (redirects, heredocs, `node` scripts) are NOT scope-checked. Therefore the guard is a HARD boundary only for agents whose `tools:` list excludes `Bash` (planner, advisor, scout); for Bash-holding agents (dev, docs-writer) it is an advisory guardrail plus audit log (decided 2026-07-05, backlog/0014). An agent that must be strictly bounded must not be given `Bash` — that is the real enforcement mechanism; do not rely on regex heuristics over Bash commands. The `command-guard` hook (`Bash|PowerShell`, see security-hardening) does not change this: it checks command text for git, secret reads and environment dumps, and it does not check write scope.
- **Validators**: 
  - `validate-structure.mjs` (sibling to lint-docs-frontmatter.mjs) checks that emitted agents' `tools` lists respect their `writeScope` (read-only agents have no write tools; others have write tools if allowed).
  - `validate-plans.mjs` is a plan/backlog consistency checker emitted by `buildKitFileMap`, performing four checks: (A) the ordered phases table in `00-overview.md` matches frontmatter `status` values from each phase file, staying synchronized; (B) warning when a plan is all-done but not yet archived; (C) validating backlog ID format and monotonic ordering (4-digit zero-padded, e.g., `backlog/0001`, `backlog/0042`); (D) verifying bidirectional links between `status: blocked` phases and their corresponding `backlog/<id>` entries (each blocked phase must link to a backlog entry, and each entry's `source:` must point back).
  - `validate-structure.mjs` reads `.claude/agents/` and exits 1 when it cannot. Every render emits that directory, so the check is always met.

**Why this design:**
The minimality trade-off: agent registries can grow unbounded with features (roles, teams, approval workflows). This schema intentionally stays to 4 fields and reverses the earlier "no project-type registry" decision ONLY for agents, because:
1. The template will host many agents as the kit matures.
2. Derivation rules (read-only → no write tools, planner guard → parameterized) eliminate hand-maintained copies that drift.
3. The validator prevents misconfigurations that prose rules can't catch.

The emitted `tools:` list is an implementation detail (HOW), not part of the registry. `agentTools()` in `src/scaffold/shared/kit-setup.ts` emits a `tools:` line only for planner, advisor and scout. Planner (non-empty `writeScope`) gets `Read, Grep, Glob, Write, Edit, Skill, TodoWrite`. Advisor and scout (empty `writeScope`) take their lists from the internal `TOOL_OVERRIDES` map: advisor `Read, Grep, Glob, Bash, WebFetch, WebSearch, Skill, TodoWrite`; scout `Read, Grep, Glob, Skill`. A read-only agent without an override would fall back to the scout list. The dev, docs-writer and test-writer agent files emit no `tools:` line.

### Agent Workflow & Backlog Integration
Scaffolded projects now emit three coordinated artifact trees (see [[architecture/agent-workflow.en.md]]):

| Tree | Ownership | Lifecycle | Use case |
|---|---|---|---|
| `docs/` | docs-writer | Long-lived | WHAT — feature specs, decisions, system knowledge |
| `plans/` | planner | Consumable | HOW/when — phases to execute, progress tracker in `00-overview.md` |
| `backlog/` | dev (or any executor) | Append-only, lives until resolved | Deferred work, blockers, tech debt — things NOT fixable now |

The **park rule** (wired into CLAUDE.md and agent definitions) stops token-wasting retry loops:
- If a step **fails twice** and the cause is **not fixable right now** (missing info, needs user decision, environment issue, out of scope), then **STOP, do not retry a third time**.
- Set the owning phase `status: blocked`, file a backlog entry with the **Tried** section listing what failed (prevents repeating attempts), link both ways, and move on to the next workable item.
- The plan's `00-overview.md` progress table flags blocked phases inline (e.g., `blocked → backlog/0003`), and the backlog entry's `source:` field points back to the phase file.

Backlog files live at `backlog/<NNNN>-<slug>.md` (`NNNN` zero-padded to 4 digits) with frontmatter (`id`, `status: open|resolved|wontfix`, `source`, `severity`, `created`) and body sections: **Symptom**, **Tried**, **Why parked**, **Suggested direction**. When revived, the planner reads it and produces fresh phases under `plans/`.

## Shared Kit Output

**Always emitted.** Knowledge-base paths use the `{{baseDir}}` token for selective prefixing; tool-discovery paths and `.agents/` stay bare at root.

**Folder layout:**
- **Beaver's dogfood** (`baseDir = '.beaver'`): `.beaver/plans/`, `.beaver/docs/`, `.beaver/backlog/`, `.beaver/scripts/`
- **Scaffolded projects** (`baseDir = '.beaver'`): `.beaver/plans/`, `.beaver/docs/`, `.beaver/backlog/`, `.beaver/scripts/`

| File / Directory | Purpose |
|---|---|
| `AGENTS.md` (root) | Canonical Beaver Kit entry point; holds behavioral guidelines, project overview, agent routing, PARK RULE, MEMORY LIFECYCLE, DOCS-FIRST rules, and the static Provider Adapters notes |
| `.beaver/plans/README.md` | Plan artifact guide and lifecycle documentation |
| `.beaver/backlog/README.md` | Backlog artifact guide (append-only log of deferred work) |
| `.beaver/docs/README.md` | Docs knowledge-base guide |
| `.beaver/docs/INDEX.md` | Auto-generated index of all knowledge-base docs (regenerated by `build-docs-index.mjs`) |
| `.beaver/docs/_template.md` | Template for new docs; includes frontmatter schema enums for the project |
| `.beaver/docs/<feature-specs>` | Seed docs passed in via `KitParams.seedDocs` |
| `.beaver/scripts/_docs-shared.mjs` | Shared frontmatter schema helpers and path constants for docs tooling; also exports `SCRIPTS_DIR`, used for the INDEX header |
| `.beaver/scripts/build-docs-index.mjs` | Regenerates `docs/INDEX.md` from frontmatter |
| `.beaver/scripts/build-memory-index.mjs` | Regenerates each `.agents/memory/<agent>/MEMORY.md` index from the per-file entries; never overwrites a legacy (marker-less) index |
| `.beaver/scripts/lint-docs-frontmatter.mjs` | Validates doc frontmatter completeness and correctness |
| `.beaver/scripts/validate-structure.mjs` | Validator: checks agents' `tools` lists respect `writeScope` constraints + per-file memory checks (frontmatter, entry and per-agent budgets, stale index, legacy WARN; see "Agent Memory Lifecycle") |
| `.beaver/scripts/validate-plans.mjs` | Validator: checks plan/backlog consistency (ordered phases, bidirectional links, backlog ID format) |
| `.beaver/scripts/docs-first-reminder.sh` | Hook script; logs reminder to read docs before opening source files (triggered by symbol name) |
| `.beaver/scripts/agent-guard-core.mjs` | Core ACL implementation; imported by the Claude adapter `.claude/scripts/agent-guard.mjs` |
| `.beaver/scripts/audit-log.mjs` | Appends deny lines to `.agents/audit.log`; imported by both Claude guard adapters |
| `.beaver/scripts/command-guard-core.mjs` | Pure shell-command checker (dangerous git, secret reads, environment dumps); imported by the command-guard adapter |
| `.agents/memory/<agent>/` (root) | Per-agent memory: a generated `MEMORY.md` index (empty on first run) plus one `<slug>.md` per fact (`dev`, `docs-writer`, `planner`, `advisor`, and optionally `test-writer`) — see "Agent Memory Lifecycle" |

## Claude Code Output

**Always emitted** (see Shared Kit Output).

| File / Directory | Purpose |
|---|---|
| `CLAUDE.md` | Claude Code adapter; imports AGENTS.md via `@AGENTS.md` directive; adds Claude-only skills and settings notes |
| `.claude/settings.json` | Claude Code workspace config (env vars, permissions, hooks) |
| `.claude/scripts/agent-guard.mjs` | Claude adapter; enforces agent `writeScope` boundaries |
| `.claude/scripts/command-guard.mjs` | Claude adapter for the `Bash` and `PowerShell` PreToolUse hook; denies dangerous git, secret reads and environment dumps (accident prevention, not a boundary) |
| `.claude/agents/dev.md` | Dev agent (project-specific, write-capable) |
| `.claude/agents/docs-writer.md` | Docs-writer agent (read-only docs, writes to `docs/`) |
| `.claude/agents/planner.md` | Planner agent (writes resumable plans to `plans/`) |
| `.claude/agents/advisor.md` | Advisor agent (read-only: trade-off analysis and brainstorming) |
| `.claude/agents/scout.md` | Scout agent (read-only: cheap factual lookups) |
| `.claude/agents/test-writer.md` | Test-writer agent (optional, only if testing framework selected) — never for backend Go or fullstack Go |
| `.claude/skills/<slug>-conventions/SKILL.md` | Conventions skill (real file; Claude reads from `.claude/skills/`) |
| `.claude/skills/<slug>-docs/SKILL.md` | Docs skill (real file; Claude reads from `.claude/skills/`) |
| `.claude/skills/<slug>-memory-retro/SKILL.md` | Memory retro skill: one fate per entry (delete stale, delete recorded elsewhere, promote, keep, merge) |

### Agent Memory Lifecycle

Agent memory is SHORT-TERM, one fact per file, with a generated index. Decision source: `.beaver/plans/.archive/memory-per-file/00-overview.md` (locked decisions 1-4). Implementation: `kit-assets/scripts/_docs-shared.mjs`, `build-memory-index.mjs`, `validate-structure.mjs`. Scaffolded kits use the same `baseDir = '.beaver'`, so commands read `node .beaver/scripts/...` in both beaver and scaffolded projects.

- **Layout**: `.agents/memory/<agent>/` (`.agents/` is hardcoded at root, is not a tool-discovery path, and is never baseDir-prefixed). `MEMORY.md` is a GENERATED index and is never hand-edited. Each fact is one `<slug>.md`. The slug is lowercase kebab-case by convention (`^[a-z0-9][a-z0-9-]*$`); the validator does not check filenames against that regex, only that `name` equals the slug.
- **Entry frontmatter** (flat; parsed by `parseFrontmatter()`): `name` equals the filename slug; `description` is one line of at most 150 chars; `type` is `gotcha`, `decision`, `feedback` or `reference`; `keywords` is an inline array of 1–8 lowercase terms; `updated` is `YYYY-MM-DD`. The body follows. Entries are at most 60 lines.
- **Index line**: `renderMemoryIndex()` writes a title, the generated-marker line, then one `- [slug](slug.md) — description — \`kw1, kw2\`` per entry, sorted by slug, with no timestamps. Zero entries renders `_(no entries yet)_`. A `MEMORY.md` without the marker line is legacy.
- **Generation**: `node .beaver/scripts/build-memory-index.mjs [agent]` rewrites each agent's index. It never overwrites a legacy `MEMORY.md`; it logs `skip <agent>: legacy MEMORY.md — run memory-retro`. Migrating an agent therefore ends with the agent replacing its `MEMORY.md` with the marker header, then running the script.
- **Rerun**: kit-only reruns create a missing `MEMORY.md` only, so an existing index is kept (see `kit-only.spec.en.md`).
- **Retrieval (MEMORY-FIRST)**: before a task, read your own `MEMORY.md`, grep `^keywords:` and `^description:` across `.agents/memory/*/`, open at most five matching entries, and verify any path or symbol they name against the code.
- **Write protocol**: an agent updates an existing entry before creating a new one, keeps one fact per file, and reruns the index script. An agent without Bash says in its report that the script must be rerun.
- **advisor writes nothing**: it returns complete entry text, or exact update and delete instructions, in its report. The main session applies them under `.agents/memory/advisor/` and reruns the script. Why: `memory: project` most likely made Claude Code auto-enable Read, Write and Edit for the agent (known only from a docs summary, not verified here). Observed: after that key was dropped, a fresh advisor run on 2026-11-29 showed neither Write nor Edit, and `.claude/agents/advisor.md` lists neither in `tools:`. Writing through Bash would bypass the guard.
- **Guard**: within `.agents/memory`, each kit agent in `WRITE_SCOPES` may write only its own `.agents/memory/<agent>/` prefix (`kit-assets/scripts/agent-guard-core.mjs`, function `checkWritePermission`). Agents outside `WRITE_SCOPES` and the main session (no agent type) pass without a check.
- **No native memory**: the Claude agent files carry no `memory:` key. Claude's native agent memory sits outside the guard, so the kit keeps memory under `.agents/memory/`.
- **Validator** (`validate-structure.mjs`, run as `node .beaver/scripts/validate-structure.mjs`):
  - Per entry: frontmatter present; `name` equals the slug; `description` present (error) and at most 150 chars (warn); `type` in the enum (error); `keywords` 1–8 lowercase terms (error); `updated` as `YYYY-MM-DD` (error); the whole file, frontmatter included (`lineCount` in `readMemoryEntries()`), over 60 lines warns, at 120 errors.
  - Per agent: over 60 entries warns, at 120 errors. Both suggest the retro.
  - `MEMORY.md` must equal the regenerated output; otherwise it is a stale-index error.
  - A marker-less `MEMORY.md` is legacy: a WARN (`legacy format, run memory-retro`), and that agent's other memory checks are skipped.
  - No TTL or expiry checks.
  - CRLF: the validator and `readMemoryEntries()` normalise `\r\n` to `\n` before comparing, so checkout line endings do not change results.
- **Budgets**: ≤ 60 lines per entry and ≤ 60 entries per agent. Over either warns; at 120 of either the validator fails (exit 1).
- **Promote**: durable, architecture-level truth (formats, protocols, design rules) is moved into the relevant `docs/` spec by docs-writer, then the entry is deleted. Memory holds only recent gotchas, temp state, and facts not yet stable enough for docs.
- **Invalidate**: any change that renames a path, scope or convention runs `grep -rl <old> .agents/memory/` and updates or deletes the matching entries in the same change.
- **Retro triggers**: (a) the emitted `<slug>-memory-retro` skill, when the validator warns or on request; (b) plan archival, per `plans/README.md`.
- **Seed**: `.agents/memory/_seed.md` is the empty generated-index header, so a new agent starts with `_(no entries yet)_`.

## KitParams Structure

The `KitParams` object (passed from per-type templates to `buildKitFileMap`) carries:

```typescript
interface KitParams {
  projectName: string;
  slug: string;
  productDescription: string;    // required: one-line project summary
  baseDir?: string;              // knowledge-base prefix; buildKitFileMap defaults to ''
  flowEnum: string[];
  layerEnum: string[];
  reminderTrigger: string;
  projectSections: string;       // project-type stack/conventions/architecture body for AGENTS.md
  extraRoutingRows: string;      // extra agent routing table rows (e.g., test-writer if testing is on)
  claudeExtras?: string;         // optional: Claude-only lines appended to the CLAUDE.md adapter; defaults to ''
  conventionsSkill: string;
  devAgent: string;
  seedDocs: FileMap;             // seed docs under docs/features/
  devWriteScope?: string[];      // overrides dev's writeScope for non-src/-shaped stacks
  testWriteScope?: string[];
  testing?: { testWriterAgent: string; testAuthorSkill: string };  // present only when a test framework is selected
}
```

**Field notes:**
- `baseDir`: Selective prefix for knowledge-base paths (`plans/`, `docs/`, `backlog/`, `scripts/`) only. Tool-discovery paths (`.claude/`, AGENTS.md, CLAUDE.md) and `.agents/` always render at root regardless of baseDir.
  - `buildKitFileMap` defaults `baseDir` to `''` (bare paths). The react-vite, chrome-extension, backend, fullstack and kit-only callers pass `'.beaver'`, so beaver's dogfood and scaffolded projects both use `.beaver/plans/`, `.beaver/docs/`, etc.
  - Knowledge-base is centrally located at `.beaver/` for both beaver and scaffolded projects, keeping root clean
- `devWriteScope` / `testWriteScope`: never pass a `scripts/` entry. `kb()` rewrites it to `.beaver/scripts/`, which would open the guard's own directory. Backend Node passes `testWriteScope: ['test/']`. Backend Go passes a `devWriteScope` starting with `internal/` (then `cmd/`, `go.mod`, `go.sum`, the env/ignore/Docker files, `README.md`, `.github/`, `backlog/`, `plans/`) and no `testWriteScope`. Neither language lists `data/` or `.env`. Fullstack passes `devWriteScope` `['web/', 'server/', 'data/', 'Dockerfile', 'docker-compose.yml', 'package.json', '.github/', 'backlog/', 'plans/']` (`web/` first, so it is dev's primary owned directory) and, for Node with testing STANDARD only, `testWriteScope` `['web/test/', 'server/test/', 'web/src/', 'server/src/']` (`web/test/` first, so it differs from dev's). Fullstack Go passes no `testWriteScope`. Fullstack lists `data/` in dev's scope; the kit's prose rules still forbid editing `data/*.json` by hand, and the guard does not enforce that.

The split `projectSections` + `extraRoutingRows` + optional `claudeExtras` replaced the pre-0016 `claudeMd: string` field, keeping the AGENTS.md project sections neutral and the Claude-only content in the adapter.

## Key Decisions

### 1. AGENTS.md is Canonical
AGENTS.md, the open standard, is emitted with every kit and holds all vendor-neutral content (guidelines, project overview, agent routing, rules). This reverses the prior design where CLAUDE.md was treated as primary.

**Rationale:** Vendor neutrality; single source of truth for shared knowledge.

### 2. CLAUDE.md = Thin Adapter
CLAUDE.md is a pure adapter, emitted with every kit: it opens with `@AGENTS.md` (import directive for Claude Code) and then adds Claude-only content. Claude Code does not read AGENTS.md natively (open issue anthropics/claude-code#34235, decided 2026-07-05), so the adapter pattern bridges the gap without duplicating or bloating AGENTS.md.

**Rationale:** Minimal cognitive load; Claude users get one import + Claude-specific notes; shared content stays in one place.

### 3. Provider Notes Are Static Text in the Asset
The Claude Code notes in AGENTS.md's "Provider Adapters" section (where Claude Code finds the entry point, subagents, skills, workspace config and the write-scope hook) are static text in `kit-assets/AGENTS.md`. The renderer does not compute them and AGENTS.md has no token placeholder for them. Claude has native agent memory, which beaver does not use (no `memory: project`), so the kit keeps memory under `.agents/memory/`.

**Rationale:** Content stays clean and reusable; there is a single provider and nothing to switch per render; the notes are easy to update in one place.

### 4. Agents are ALWAYS Defined Declaratively
Agents are defined in a minimalist registry (4 fields: name, model, writeScope, memory) with derived constraints (read-only → no write tools, agent-guard parameterized from registry, validator checks consistency). This reverses the "no project-type registry" principle ONLY for agents because the template will host many and hand-maintained copies drift.

**Rationale:** Scalability; consistency; validator-enforced invariants prevent misconfigurations.

### 5. Product Description is Required
When Beaver Kit is enabled, the user is prompted for a one-line project summary. This field is rendered into AGENTS.md's `## Project Overview` section, providing all agents (especially advisor and dev on first run) with immediate context about the project's domain and purpose.

**Rationale:** Faster agent onboarding; better decision-making; agents don't have to reverse-engineer the project from source.

### 6. Chrome-extension Gets No Testing Menu
Chrome-extension gets no testing menu (and therefore no test-writer) for now.

**Rationale:** Limited scope; test-writer is react-vite-only until testing patterns stabilize for extensions.

### 7. Backend Go and Fullstack Go Get No Test-Writer
Backend Go never emits the test-writer or test-author skill, even when testing STANDARD is chosen. Fullstack Go follows the same rule: its dev agent writes the Go `*_test.go` files and the web tests for its own change. `validate-structure` requires a unique primary owned directory (`writeScope[0]`) per agent, and a Go test-writer would collide with dev on `internal/` (plan backend-fullstack R1, backlog 0018). With testing STANDARD the Go dev agent writes `*_test.go` files beside the code and runs `go test ./...`.

**Rationale:** A test-writer scoped to `internal/` would fail validate-structure. Go's convention keeps tests beside the code, so there is no separate test directory to own.

### 8. Fullstack Emits One Kit at the Root
A fullstack project emits a single kit at the repository root that covers both `web/` and `server/`; the two halves never carry their own kit. `getFullstackKitFileMap` is written fresh rather than merged with the react-vite or backend adapters, and reuses only `backendSlug`. Its layer enum is `web, server, _cross`; its flow enum is `ui, api, data, [auth], infra, architecture, onboarding, _meta`. The conventions skill and dev agent add two rules: never import across `web/` ↔ `server/` (the HTTP contract is the only coupling), and the browser reads the API origin from `VITE_API_URL` while the server allows it through `CORS_ORIGIN` (no Vite dev proxy). The seed doc is one end-to-end notes spec (`docs/features/notes/notes.spec.en.md`, layer `_cross`).

**Rationale:** Claude Code discovers kit files at the repository root only, so nested kits under `web/` or `server/` would be ignored and would collide with the root one. Writing the adapter fresh avoids refactoring the existing adapters' prose into shared fragments.

### 9. Backlog as File-Based Append-Only Log
Backlog is a file-based append-only log, not GitHub Issues — agents read/write it directly, it travels with git, no network round-trip. Single source of truth to avoid drift.

**Rationale:** Simplicity; agents own the full decision loop; no external dependency; history is preserved locally.

### 10. Park Rule is Mandatory
The park rule is mandatory in the kit-emitted AGENTS.md and agent templates so every user of the kit applies it consistently.

The "## Park rule (anti-loop)" section is the same in every dev agent template (each project type's `templates/kit-setup.ts`, `src/scaffold/backend/templates/kit-go.ts`, and every `src/scaffold/kit-only/templates/*-skeleton.ts`). It is kept as a literal copy in each template, with no shared helper, because indirection for one paragraph costs more than it saves. Copy it literally into any new dev agent template.

**Rationale:** Token efficiency; blocks infinite retry loops; establishes a shared protocol for blocked work.

### 11. Beaver Dogfoods the Same Kit Shape
The beaver repo itself dogfoods the same kit (this docs/ tree, AGENTS.md, CLAUDE.md, .claude/, plans/, backlog/), with CLI-specific enums.

**Rationale:** Eats its own dog food; discovers UX issues early; kit is battle-tested by the dev team.

### 12. Knowledge-Base Paths Are Movable via {{baseDir}} Token
The kit uses a selective `{{baseDir}}` token to prefix knowledge-base paths (plans/, docs/, backlog/, scripts/) while keeping tool-discovery paths (`.claude/`, AGENTS.md, CLAUDE.md) and `.agents/` fixed at root. Beaver's dogfood and the scaffolded kits (react-vite, chrome-extension, backend, kit-only) pass `baseDir = '.beaver'`.

**Rationale:** 
- **Consistent structure:** both beaver and scaffolded projects place knowledge-base under `.beaver/` for a cleaner root, keeping product code (`src/`, `test/`, etc.) at the top level.
- **Familiar convention:** matches patterns in other frameworks (`.next/`, `.vite/`, `.cache/`, `.nuxt/`), so users already expect build artifacts and internal tooling to be nested.
- **Single codebase, same layout:** one kit rendering engine serves both beaver and scaffolded projects with the same `baseDir` value — no code duplication or conditional branching.
- **Future-proof:** other CLI tools can adopt `.beaver/` convention without forking kit rendering logic.

## Related Files
- src/scaffold/shared/kit-setup.ts
- src/scaffold/react-vite/templates/kit-setup.ts
- src/scaffold/chrome-extension/templates/kit-setup.ts
- src/scaffold/kit-only/templates/react-vite-skeleton.ts
- src/scaffold/kit-only/templates/chrome-extension-skeleton.ts
- src/scaffold/kit-only/templates/generic-skeleton.ts
- .claude/scripts/agent-guard.mjs
- src/scaffold/backend/templates/kit-setup.ts — backend kit adapter (`getBackendKitFileMap`, Node params; dispatches Go to kit-go.ts)
- src/scaffold/backend/templates/kit-go.ts — Go half of the backend kit adapter (`goKitParts`)
- src/scaffold/backend/templates/backend-map.ts — `getBackendFileMap`; calls the kit adapter when `cart.ai !== 'NOT_USING'`
- src/scaffold/kit-only/templates/backend-skeleton.ts — backend kit-only skeleton
- src/scaffold/fullstack/templates/kit-setup.ts — fullstack kit adapter (`getFullstackKitFileMap`)
- src/scaffold/fullstack/templates/fullstack-map.ts — `getFullstackFileMap`; calls the fullstack kit adapter when `cart.ai !== 'NOT_USING'`
- src/scaffold/kit-only/templates/fullstack-skeleton.ts — fullstack kit-only skeleton
- test/fullstack-filemap.test.ts — fullstack kit tests (one root AGENTS.md, no kit paths under web/ or server/)
- .beaver/scripts/validate-structure.mjs
- .beaver/scripts/validate-plans.mjs
- src/options/chrome-extension/index.ts
- src/options/react-vite/index.ts
- src/options/kit-only/index.ts
- .beaver/backlog/README.md
- .beaver/plans/README.md
- .beaver/docs/architecture/agent-workflow.en.md (parent feature; covers park rule and backlog lifecycle)
- test/kit-paths.test.ts — every knowledge-base path in kit text exists in the render (backlog 0027)
- test/backend-kit.test.ts — backend kit tests
- kit-assets/AGENTS.md (canonical skeleton asset; tokens: projectName, productDescription, projectSections, extraRoutingRows, plansDir, docsDir, backlogDir, scriptsDir)
- kit-assets/CLAUDE.md (adapter skeleton asset; tokens: projectName, slug, testAuthorSkillRef, claudeExtras)
- kit-assets/.claude/scripts/command-guard.mjs (command-guard adapter asset; token: scriptsDir)
- kit-assets/scripts/command-guard-core.mjs (pure shell-command checker; no tokens; imports nothing)
- kit-assets/scripts/audit-log.mjs (deny log helper, used by both Claude guard adapters)
