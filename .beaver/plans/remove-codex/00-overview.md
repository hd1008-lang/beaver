---
plan: 0021
title: Remove Codex support (product, assets, dogfood)
status: in-progress
created: 2026-11-29
commit_boundary: per-phase
---

## Goal

beaver generates a kit for Claude Code only. No menu, renderer path, shipped asset, dogfood file
or current document offers or describes Codex. Version target: 3.0.0.

Specs (WHAT): `.beaver/docs/features/{beaver-kit,kit-only,security-hardening,react-vite}/`.
They describe the two-provider state until phase 03; until then this plan wins on Codex points.

## Locked decisions (user-approved)

1. `CODEX` and `BOTH` leave `REACT_MENU_AI`, `CHROME_MENU_AI`, `BACKEND_MENU_AI`, `KIT_MENU_AI`.
   Fullstack has no own AI menu: `src/options/fullstack/index.ts` reuses `BACKEND_MENU_AI`.
   The first three keep `NOT_USING` and `CLAUDE`.
2. `provider`, `aiToProvider`, `wantClaude`, `wantCodex`, `codexOnly` are removed with no replacement.
3. The Codex assets, dogfood files, skill links and Codex guard test are deleted.
4. Kept: `AGENTS.md` canonical with `CLAUDE.md` as thin adapter, `.agents/memory/`, archived plans,
   resolved backlog, done phase files. beaver never deletes `.codex/` or `.agents/skills/` in a
   user's project, including on a `--ai` rerun.
5. 3.0.0 does not authorise a release: Backend Go and Fullstack still throw
   "not implemented yet".
6. Pending backend-fullstack phases are amended; phases 01-03 and the stale phase-04 tracker row
   are untouched.

## Plan-level decisions

- **Kit-only drops `ai` entirely**: `KIT_MENU_AI`, `KIT_MENU_AI_VALUE`, `KitOnlyCore.ai`, `menuAI`.
  With one value and no "Not Using", only `aiToProvider` read it. A constant field is speculative.
  The other carts keep `ai`: it still decides whether a kit is emitted.
- **Keep the agent-guard-core / agent-guard split**; change comments only. The core is imported
  directly by `test/agent-guard-core.test.ts`. Also, a rerun over an old dual kit leaves the user's
  `.codex/scripts/*`, which import `agent-guard-core.mjs` and `audit-log.mjs`; merging would break them.
- **Inline `adapterNotes`** into `kit-assets/AGENTS.md` and drop the token: the text is constant now.
  Keep the `## Provider Adapters` heading so rendered Claude output stays byte-identical. Asset
  and renderer change together (`interpolate()` throws on leftovers).
- `buildKitFileMap` emits test-writer whenever `params.testing` is set.
- `validate-structure.mjs` needs no change. It exits 1 without `.claude/agents`; after this plan every
  render has that directory (today a Codex-only render fails it).

## Security: coverage comparison

`codex-permission-guard.mjs` ran only in Codex sessions, so a **Claude session loses nothing**.
Compared with what Claude has (`kit-assets/.claude/settings.json`):

| Codex guard | Claude side | Result |
|---|---|---|
| git push/commit/merge/rebase/tag/branch -D,-d/reset --hard/clean | same list in `permissions.deny`, as `Bash(...)` rules | same list; no rule names the PowerShell tool |
| cat/grep/... of .env, *.pem, *.key, credentials, secrets, .ssh, .aws | `sandbox.filesystem.denyRead`, same 8 patterns | **lesser or unverified**: settings never set `sandbox.enabled`, and there is no `permissions.deny` `Read(...)` rule |
| bare `env` / `printenv` denied | five env vars in `sandbox.credentials` | **lesser**: no command rule |
| curl / wget / Invoke-WebRequest denied | `permissions.ask` | **lesser**: promptable, not denied |
| each denial written to `.agents/audit.log` | native denials never reach the log | **lesser**: only write-scope denials are logged |
| write scope (`agent-guard-codex.mjs`) | `agent-guard.mjs`, same core | equal |

Lost for everyone: 9 executable guard tests and the "unknown" audit-line test. After this plan no test
executes a command-level denial. The existing Claude-side gap is **not fixed here**; phase 04 files
it as backlog 0024 (text below). Phase 03 must not claim the Claude side is equivalent.

## Gate 0 (human, before phase 01)

Commit the existing working tree (about 94 entries: plan 0019 plus the `--ai` rerun fix), then have
a clean `git status`. These phases overlap those files, so starting dirty would mix the commits.

## Expected numbers

Baseline is as measured in the request. Later rows are **computed** from the test sources and the
asset list, not measured. A mismatch means: stop, explain the difference, correct the number here.

| After | tests / files | dogfood rendered/differing/missing/orphaned | npm pack files |
|---|---|---|---|
| Gate 0 | 140 / 10 | 33/0/0/0 | 38 |
| 01 | 141 / 10 | 33/0/0/0 | 38 |
| 02 | 103 / 9 | 23/0/0/0 | 28 |
| 03 | 103 / 9 | 23/0/0/0 | 28 |
| 04 | 103 / 9 | 23/0/0/0 | 28 |

Phase 01: +1 (rerun keeps user's Codex files). Phase 02, from 141: golden -10, codex guard -9,
audit-log -1, parse-emitted -6, filemap-snapshots -12 = 103. `typecheck` exits 0 and
`validate-structure` prints passed at every phase.

## Ownership

- `dev`: `src/`, `test/`, `package.json` (lockfile through npm), `kit-assets/`, `.beaver/plans/`,
  `.beaver/backlog/`. `docs-writer`: `.beaver/docs/`.
- Main session: `README.md`, `.gitattributes`, deleting `.codex/` and `.agents/skills/`, running regen
  (it writes `.claude/`, `.codex/`, `.beaver/scripts/`), ticking steps for `docs-writer`/`advisor`.
- `advisor` returns memory text; the main session writes it. Other agents edit their own memory.
- Claude never commits. A human commits each phase.
- Deletions are by exact file name. No recursive delete, no wildcard. Empty directories go through
  non-recursive `fs.rmdirSync`, which fails if something unexpected is inside: then stop and report.
- A guard denial: stop and report; no shell workaround.

## Rollback

Each phase is one commit; `git revert` in reverse order 04, 03, 02, 01 (human). Phase 02 is atomic:
never revert only part of it. Before its commit, restore tracked files with
`git restore --source=HEAD -- <named paths>` (human). Nothing is published, so no registry rollback.

## Non-goals

- Closing the Claude-side security gap (backlog 0024). Fixing `ci.yml` paths (backlog 0023).
- Renaming `## Provider Adapters` or removing the generic word "provider" from React code.
- Any code for Backend Go or Fullstack. Any release.
- `.claude/settings.local.json`: personal permission file with one stale Codex entry; the user may
  remove it, agents do not edit permission settings.

## First-touch dev tasks (planner cannot write backlog)

Phase 04, next free id (0024 when written). Body, with the frontmatter required by
`.beaver/backlog/README.md` (title: "Claude-side command protections weaker than the removed
Codex guard", status open, severity medium, source `plans/remove-codex/04-version-and-close.md`):

> **Symptom** - `kit-assets/.claude/settings.json` lists `sandbox.filesystem.denyRead` and
> `sandbox.credentials` but never sets `sandbox.enabled`; there is no `Read(...)` deny rule; git-deny
> and network-ask rules cover `Bash(...)` only, not the PowerShell tool; nothing denies bare
> `env`/`printenv`; native denials are not in `.agents/audit.log`. No test executes these rules.
> **Tried** - Nothing; found by reading the settings while planning Codex removal.
> **Why parked** - Pre-existing, out of scope there, and needs a product decision.
> **Suggested direction** - Verify against current Claude Code docs whether `denyRead` is inert without
> `sandbox.enabled` (and on native Windows); then consider `Read(...)` deny rules, PowerShell twins of
> the Bash rules, and a PreToolUse command guard with its own tests.

## Ordered phases

| # | Phase | Status | Steps | Updated |
|---|---|---|---|---|
| 01 | menus-and-cart | done | 8/8 | 2026-11-29 |
| 02 | renderer-assets-dogfood | pending | 0/14 | 2026-11-29 |
| 03 | docs-and-memory | pending | 0/9 | 2026-11-29 |
| 04 | version-and-close | pending | 0/7 | 2026-11-29 |
