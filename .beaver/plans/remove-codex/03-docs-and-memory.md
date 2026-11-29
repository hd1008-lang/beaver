---
phase: 03
title: Specs, README and agent memory
status: pending
depends_on: [02]
---

**Owners:** per step. The main session ticks the boxes for `docs-writer` and `advisor`.

## Goal

Current docs and memory describe a Claude-only kit, with the security loss stated plainly.

## Steps

- [ ] **[docs-writer]** `.beaver/docs/features/beaver-kit/beaver-kit.spec.en.md`: drop keywords `dualprovider`,
  `toml`, `codexhooks`, `agentstoml`; remove "Provider Choice Option", "Codex Provider Output" (with
  "Codex integration facts") and Key Decision "Provider Choice is Selectable"; fold "Claude Provider
  Output" into always-emitted output; fix the context, Root-Discovery, Canonical, Product-description
  (menu values; kit-only asks the description and no AI question), `KitParams`, `baseDir`, agent-guard-core
  row and Related Files (`adapterNotes` token gone). Key Decisions 1-3: AGENTS.md stays canonical
  and neutral, CLAUDE.md the adapter; provider notes are static text in the asset. State that the kit
  validator's `.claude/agents` requirement is always met, and that pre-3.0.0 `.codex/` files are never deleted.
  Remove every `.agents/skills/` row; the memory-retro skill is at `.claude/skills/`.
- [ ] **[docs-writer]** `.beaver/docs/features/security-hardening/security-hardening.spec.en.md`: remove the Codex
  SECRET_READ, NETWORK_EGRESS, fail-mode, asymmetry and drift sections, and the two Codex audit-log
  sources. Record the comparison table of 00-overview as "Known limits", including "unverified: `denyRead`
  without `sandbox.enabled`". Correct the claims naming `SENSITIVE_FILE_PATTERNS` /
  `buildCodexSecretFileTargetSource()` in `src/scaffold/shared/kit-setup.ts`: neither exists
  there now; the patterns live in `kit-assets/.claude/settings.json`.
- [ ] **[docs-writer]** `.beaver/docs/features/kit-only/kit-only.spec.en.md`: questions are directory, name, type,
  description (Key Decision 1 says 3 and the flow list omits description); no AI choice; a rerun
  never deletes an existing `.codex/` or `.agents/skills/`.
- [ ] **[docs-writer]** `.beaver/docs/features/react-vite/react-vite.spec.en.md`: AI section and "Claude/both modes"
  phrases (three places). `.beaver/docs/architecture/agent-workflow.en.md`: no Codex text; leave
  unless the grep below hits. React "provider" wording stays.
- [ ] **[docs-writer]** Update `updated:`; run `node .beaver/scripts/build-docs-index.mjs` and
  `node .beaver/scripts/lint-docs-frontmatter.mjs`. Never hand-edit `INDEX.md`.
- [ ] **[main]** `README.md`: remove the `.codex/` tree line; `.agents/` line becomes "Shared agent memory". Do not
  touch the version line yet (phase 04).
- [ ] **[dev + planner]** Own memory. dev: `kitparams-render-fields` (no `provider`), `inquirer-needs-tty` (the
  packed `--ai` flow now has 4 prompts; its "43 files" figure was for the old flow). planner:
  `byte-identical-render-diff` ("all provider modes x testing on/off" becomes "testing on/off").
- [ ] **[advisor, then main]** advisor returns full text for `kit-shared-seam` (no provider axis, no `aiToProvider`,
  no buckets), `provider-root-discovery-constraint` (no Codex scripts or skill twins) and, if it
  lists the kit-only AI prompt, `menu-prompt-duplication`. The main session writes it under
  `.agents/memory/advisor/`.
- [ ] **[main]** `node .beaver/scripts/build-memory-index.mjs`; verify no memory entry names a removed symbol or path.

## Verify

- `lint-docs-frontmatter`, `validate-structure` (no memory WARN), `validate-plans` exit 0.
- `git grep -niE "codex|dualprovider|aiToProvider|agents/skills|toml" -- .beaver/docs .agents/memory README.md`
  prints only lines saying pre-3.0.0 files are kept, the security comparison, or an explicitly historical fact.
- `git grep -n "provider:" -- .beaver/docs/features/beaver-kit` prints no KitParams field.
- `npm test`: 103 / 9; regen `--check` 23/0/0/0 (no render input changed).

## Notes / risks

- The specs' other stale facts are out of scope; report them, do not rewrite.
- Rollback: revert the commit; nothing executable depends on this phase.

Commit message (human): `docs: describe the Claude-only Beaver Kit` (memory may be a second commit:
`chore(memory): align agent memory with Codex removal`).
