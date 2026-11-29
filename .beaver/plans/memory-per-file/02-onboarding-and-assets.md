---
phase: 02
title: Seed, AGENTS.md, onboarding text (Claude + Codex), retro skill, drop memory:project, regen
status: pending
depends_on: [01]
---

**Owner:** `dev`, except step 13 (main thread — see note).

## Goal

Every emitted asset and template describes and seeds the per-file format with the MEMORY-FIRST
protocol, no Claude agent carries `memory: project`, and the dogfood + snapshots are regenerated
with only these expected changes.

## Canonical wording (copy verbatim; `{{…}}` are existing tokens)

**A — `harness-assets/AGENTS.md:27`** (replaces the "Each agent has persistent memory …" line):

> Each agent has persistent memory at `.agents/memory/<agent>/` — one fact per `<slug>.md` (flat frontmatter: `name` = slug, `description` ≤ 150 chars, `type: gotcha | decision | feedback | reference`, `keywords: [1–8 lowercase terms]`, `updated: YYYY-MM-DD`) plus a generated `MEMORY.md` index (`node {{scriptsDir}}/build-memory-index.mjs` — never hand-edit it). Do NOT use the general assistant for work an agent owns — always delegate.
>
> **MEMORY-FIRST RULE:** before starting a task, read your own `.agents/memory/<agent>/MEMORY.md` index, then grep `^keywords:` and `^description:` across `.agents/memory/*/` for the task's terms (other agents' memory is read-only to you), open at most 5 best-matching entries, and verify any path or symbol an entry names against the real code before relying on it. When you learn something: update an existing entry before creating a new one; one fact per file; rerun `build-memory-index.mjs`.

**B — `harness-assets/AGENTS.md:29`** (replaces the MEMORY LIFECYCLE paragraph):

> **MEMORY LIFECYCLE:** agent memory is short-term, not an append-only log. `node {{scriptsDir}}/validate-structure.mjs` enforces valid entry frontmatter, an up-to-date index, ≤ 60 lines per entry (fails at 120) and ≤ 60 entries per agent (fails at 120). Durable, architecture-level truth gets promoted into `{{docsDir}}/` and the entry deleted; one-off fix notes already recorded in `{{plansDir}}/` or `{{backlogDir}}/` don't belong there. Any change that renames a path/scope/convention must `grep -rl <old> .agents/memory/` and update or delete the matching entries in the same change. Over budget, on a `legacy format` warning, or when archiving a plan, run the project's memory-retro skill.

**C — `harness-assets/AGENTS.md:37`** tail: `… → commit together; agents add or update a memory entry (and rerun \`build-memory-index.mjs\`) when they learn a gotcha.`

**D — agent onboarding step 1** (each agent, own name): `Follow the MEMORY-FIRST RULE in AGENTS.md: read \`.agents/memory/<agent>/MEMORY.md\` (index), grep \`.agents/memory/*/\` keywords/descriptions for the task, open ≤ 5 matching entries, verify named paths/symbols.`
**E — agent "append" step** (each agent): `Record new gotchas as one \`.agents/memory/<agent>/<slug>.md\` entry each (update an existing entry first), then run \`node {{scriptsDir}}/build-memory-index.mjs\`.`
For **planner** only, E ends instead: `… then state in your report that \`node {{scriptsDir}}/build-memory-index.mjs\` must be rerun (you have no Bash).`
For **scout** (no memory of its own): add D as a read-only recall step, no E.

## Steps

- [ ] Replace `harness-assets/.agents/memory/_seed.md` with the exact empty-index render:
  `# {{agentName}} — Agent Memory`, blank, the `MEMORY_INDEX_MARKER` line from phase 01, blank,
  `_(no entries yet)_`, trailing `\n`. It MUST equal `renderMemoryIndex(agent, [])` byte for byte.
- [ ] `harness-assets/AGENTS.md`: apply wording A (`:27`), B (`:29`), C (`:37`).
- [ ] `harness-assets/plans/README.md:114`: rewrite to "…run a **memory retro** (memory-retro
  skill) on the executing agents' `.agents/memory/<agent>/` entries — delete entries that only
  mattered during execution, promote durable facts to `docs/`, rerun `build-memory-index.mjs`,
  and confirm `node scripts/validate-structure.mjs` reports no memory warnings."
- [ ] Rewrite `harness-assets/skills/memory-retro/SKILL.md` per-file: description mentions
  `.agents/memory/<agent>/` entries + `legacy format` warning trigger; procedure walks **entry by
  entry** with the same 5 fates (delete-stale / delete-recorded / promote / keep / merge — merge =
  fold into one file, delete the other); adds a **Migrating a legacy MEMORY.md** section (each
  bullet → one fate; kept bullets become `<slug>.md` with flat frontmatter; finally overwrite
  `MEMORY.md` with the marker header and run `build-memory-index.mjs`); invalidation sweep becomes
  `grep -rl <old> .agents/memory/`; finish = `validate-structure.mjs` shows no memory WARN/error.
- [ ] Claude agent assets: `harness-assets/.claude/agents/advisor.md` (`:12`, `:23`, and `:33`
  "the only files you ever write are your own `.agents/memory/advisor/` entries"),
  `docs-writer.md` (`:11`, `:23`), `planner.md` (`:12`, `:23`, `:66` unchanged scope wording),
  `scout.md` (add D) — apply D/E.
- [ ] Remove the `{{memoryFrontmatter}}` token from line 4 of
  `harness-assets/.claude/agents/{docs-writer,planner,advisor}.md` (→ `model: {{model}}`).
- [ ] In the same edit session, `src/scaffold/shared/harness-setup.ts`: delete
  `agentMemoryFrontmatter` (`:89-91`) and the three `memoryFrontmatter:` params (`:359`, `:369`,
  `:381`); update the `AgentDef.memory` doc comment (`:24`) to "Whether to seed the
  `.agents/memory/<name>/MEMORY.md` index on first run."
- [ ] Codex assets: `harness-assets/.codex/agents/dev.toml` (`:9`, `:21`), `docs-writer.toml`
  (`:9`, `:21`), `planner.toml` (`:9`, `:20`), `advisor.toml` (`:10`, `:21`, `:31`),
  `scout.toml` (add D) — apply D/E (plain text, no backticks, matching file style).
- [ ] `src/scaffold/react-vite/templates/harness-setup.ts`: dev agent — delete `memory: project`
  (`:356`), apply D (`:363`) and E (`:375`); test-writer — delete `memory: project` (`:395`),
  apply D (`:402`) and E (`:412`).
- [ ] `src/scaffold/chrome-extension/templates/harness-setup.ts`: delete `memory: project`
  (`:252`), apply D (`:259`) and E (`:271`).
- [ ] Harness-only skeletons: apply D to `src/scaffold/harness-only/templates/react-vite-skeleton.ts:73`,
  `generic-skeleton.ts:54`, `chrome-extension-skeleton.ts:73` (add E where the skeleton has an
  append step).
- [ ] `test/validator-selftest.test.ts:105`: delete the `memory: project` line from the
  test-writer fixture.
- [ ] **Main thread, not the dev subagent:** edit the dogfood live input `.claude/agents/dev.md` —
  delete `memory: project` (`:5`), apply D (`:12`) and E (`:24`, `{{scriptsDir}}` → `.beaver/scripts`).
  Then remove the now-unused empty native-memory dir `.claude/agent-memory/` if present
  (`rmdir` only — it must be empty; if not empty, stop and report).
- [ ] Regenerate: `npx tsx test/helpers/regen-dogfood.ts`; then `--check` must show zero drift.
- [ ] Update snapshots: `npx vitest run -u test/filemap-snapshots.test.ts`; review the `.snap`
  diff — only seed `MEMORY.md` contents, AGENTS.md memory paragraphs, plans/README line,
  memory-retro skill, agent onboarding lines, and removed `memory: project` lines may change.

## Verify

- `npm run typecheck`, `npm run build`, `npm test` all green.
- `npx tsx test/helpers/regen-dogfood.ts --check` → zero drift.
- `grep -rn "memory: project" src harness-assets test .claude` → no hits (snapshots included).
- `grep -rn "memoryFrontmatter" src harness-assets` → no hits.
- `grep -rln "MEMORY-FIRST" harness-assets/AGENTS.md AGENTS.md harness-assets/.claude/agents harness-assets/.codex/agents` lists all of them.
- Validator self-test LF/CRLF blocks pass with the new seed (proves seed == empty render; no
  `legacy format` WARN for freshly scaffolded output).
- `node .beaver/scripts/validate-structure.mjs` still exits 0 (dogfood memory stays legacy until phase 03).

## Notes / risks

- **Why step 13 is main-thread:** `.claude/agents/dev.md` is a bespoke *input* read by
  `test/helpers/beaver-params.ts:40`, not a rendered asset, and `dev`'s writeScope has no
  `.claude/` prefix — the guard denies it. Skipping it makes the golden test still pass (it's
  identity-rendered) but leaves beaver's own dev agent on the old protocol.
- **Leftover-token trap** (planner memory): removing `{{memoryFrontmatter}}` from assets and its
  params from `harness-setup.ts` must land together — keep them in this one phase.
- `.agents/**` is excluded from the regen set (`test/helpers/beaver-params.ts:49-53`), so the
  dogfood memory dirs and `.agents/skills/` twins are NOT rewritten by regen — that is phase 03's job.
- backend-fullstack phases 06/08 will add new dev-agent templates after this phase; they must
  copy wording D/E from the react-vite template (see 00-overview §Sequencing).
