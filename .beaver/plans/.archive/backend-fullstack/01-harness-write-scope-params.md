---
phase: 01
title: Parameterise harness write-scope (devWriteScope / testWriteScope)
status: done
depends_on: []
---

## Goal

`buildHarnessFileMap` accepts optional per-project-type write-scope overrides so a Go
backend can grant `dev` write access to `internal/`, `cmd/`, `go.mod` — with **zero**
behaviour change for every existing caller.

Touches exactly one file: `src/scaffold/shared/harness-setup.ts`.

## Steps

- [x] Read `.beaver/docs/features/ai-harness/ai-harness.spec.en.md` (the harness spec —
      `buildHarnessFileMap`, agent registry, writeScope ACL) before editing.
- [x] Add two optional fields to `HarnessParams`, immediately after `seedDocs`
      (currently `src/scaffold/shared/harness-setup.ts:126`):
      ```ts
      /** Override dev writeScope for stacks that are not src/-shaped (Go: internal/, cmd/). */
      devWriteScope?: string[];
      /** Override test-writer writeScope. Only meaningful when `testing` is set. */
      testWriteScope?: string[];
      ```
- [x] Inside `buildHarnessFileMap` (`:154`), derive a **local** registry instead of using the
      module-level `AGENTS` constant directly — e.g. map `AGENTS`, replacing the `dev`
      entry's `writeScope` when `params.devWriteScope` is provided; and build a local
      test-writer def from `TEST_WRITER_DEF` (`:136-148`) overridden by `params.testWriteScope`.
      Do not mutate `AGENTS` or `TEST_WRITER_DEF` — both are module-level and shared.
- [x] Repoint `agentDef()` (`:180-184`) at the local registry so its lookup returns the
      overridden `dev`, not the frozen registry entry.
- [x] Repoint `allAgents` (`:186`) at `[...localRegistry, ...(params.testing ? [localTestWriter] : [])]`.
- [x] Confirm **both** consumers observe the override — this is the whole point of the phase:
      - `writeScopesJson(...)` at `:190-192` (bakes `WRITE_SCOPES` into the emitted
        `agent-guard.mjs` / `agent-guard-core.mjs` / `validate-structure.mjs`), and
      - the `scopeList` interpolation for `.codex/agents/dev.toml` at `:398`
        (`agentDef('dev').writeScope.map(kb).join(', ')`).
- [x] Note in a code comment that `agentTools()` (`:82-87`) derives the tool list from
      `writeScope.length` — passing an **empty** `devWriteScope` array would silently make
      `dev` read-only. Callers must pass a non-empty array or omit the field.

## Verify

This phase is the **canary for the entire feature**. It is only done when both hold:

- [x] `npm test` is fully green.
- [x] **Zero snapshot churn.** `git status --porcelain test/__snapshots__/` prints nothing,
      and `git status --porcelain AGENTS.md CLAUDE.md .claude/ .codex/ .agents/` prints
      nothing. `beaverParams` (`test/helpers/beaver-params.ts:21-44`) does not pass the new
      optional fields, so `test/golden-dogfood.test.ts` and
      `test/__snapshots__/filemap-snapshots.test.ts.snap` must not move by a single byte.
- [x] `npx tsc --noEmit` is clean.

If any snapshot moves, the local-registry derivation changed default behaviour — revert and
redo rather than accepting the new snapshot.

## Notes / risks

- Carries **R1** from `00-overview.md`. The default (no override) path must stay byte-identical;
  `backlog/0018` documents why `TEST_WRITER_DEF.writeScope` keeps `'test/'` first
  (`validate-structure.mjs`'s primary-owned-dir uniqueness check reads `writeScope[0]`).
  Any override array supplied by a later phase inherits that constraint: its first element is
  the agent's primary dir and must be unique across all emitted agents.
- The knowledge-base rewrite `kb()` (`:168-173`) is applied to writeScope entries at `:191`
  and `:398`. Override arrays flow through the same `kb()` mapping — entries that do not start
  with `plans/`, `docs/`, `backlog/`, `scripts/` (e.g. `internal/`, `cmd/`) pass through
  untouched, which is the desired behaviour.
- Rollback: the change is additive and confined to one file — `git checkout --
  src/scaffold/shared/harness-setup.ts` fully reverts it.
- Verify runs read-only git commands only. Committing is a human action (see
  `commit_boundary: per-phase` in `00-overview.md`).

## Resolution (2026-08-09)

Implemented exactly as specced in `src/scaffold/shared/harness-setup.ts`:

- `HarnessParams` gained `devWriteScope?: string[]` and `testWriteScope?: string[]`,
  immediately after `seedDocs`, each with the doc comments from the Steps above (including the
  `agentTools()`/empty-array warning).
- `buildHarnessFileMap` now derives a local `agents` array (`AGENTS.map(...)`, overriding only the
  `dev` entry's `writeScope` when `params.devWriteScope` is set) and a local `testWriterDef`
  (`{ ...TEST_WRITER_DEF, writeScope: params.testWriteScope }` when set). Neither module-level
  `AGENTS` nor `TEST_WRITER_DEF` is mutated.
- `agentDef()` and `allAgents` both repointed at the local `agents`/`testWriterDef`, so both
  consumers — `writeScopesJson(...)` (baked into `agent-guard.mjs` / `agent-guard-core.mjs` /
  `validate-structure.mjs`) and the `.codex/agents/dev.toml` `scopeList` interpolation
  (`agentDef('dev').writeScope.map(kb).join(', ')`) — observe the override.

**Verification**: `npm test` — 97/97 tests green across all suites. `git status --porcelain
test/__snapshots__/ AGENTS.md CLAUDE.md .claude/ .codex/ .agents/` printed nothing — zero
snapshot/golden-dogfood churn, confirming `beaverParams` (which does not pass the new optional
fields) renders byte-identical output. `npx tsc --noEmit` clean. No surprises: the change is
additive and confined to the one file the phase scoped it to.
