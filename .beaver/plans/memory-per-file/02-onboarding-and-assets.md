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

**A — `kit-assets/AGENTS.md:27`** (replaces the "Each agent has persistent memory …" line):

> Each agent has persistent memory at `.agents/memory/<agent>/` — one fact per `<slug>.md` (flat frontmatter: `name` = slug, `description` ≤ 150 chars, `type: gotcha | decision | feedback | reference`, `keywords: [1–8 lowercase terms]`, `updated: YYYY-MM-DD`) plus a generated `MEMORY.md` index (`node {{scriptsDir}}/build-memory-index.mjs` — never hand-edit it). Do NOT use the general assistant for work an agent owns — always delegate. Sole exception: the main session writes `advisor`'s memory entries on its behalf (below).
>
> **MEMORY-FIRST RULE:** before starting a task, read your own `.agents/memory/<agent>/MEMORY.md` index (if you have one), then grep `^keywords:` and `^description:` across `.agents/memory/*/` for the task's terms (other agents' memory is read-only to you), open at most 5 best-matching entries, and verify any path or symbol an entry names against the real code before relying on it. When you learn something: update an existing entry before creating a new one; one fact per file; rerun `build-memory-index.mjs` (no shell access: say in your report that it must be rerun). `advisor` never writes: it returns the complete entry (path, frontmatter, body), or update/delete instructions, verbatim in its report. The main session applies them under `.agents/memory/advisor/` and reruns `build-memory-index.mjs`; no other agent may write there, so a subagent that called `advisor` passes the text up unchanged.

**B — `kit-assets/AGENTS.md:29`** (replaces the MEMORY LIFECYCLE paragraph):

> **MEMORY LIFECYCLE:** agent memory is short-term, not an append-only log. `node {{scriptsDir}}/validate-structure.mjs` enforces valid entry frontmatter, an up-to-date index, ≤ 60 lines per entry (fails at 120) and ≤ 60 entries per agent (fails at 120). Durable, architecture-level truth gets promoted into `{{docsDir}}/` and the entry deleted; one-off fix notes already recorded in `{{plansDir}}/` or `{{backlogDir}}/` don't belong there. Any change that renames a path/scope/convention must `grep -rl <old> .agents/memory/` and update or delete the matching entries in the same change. Over budget, on a `legacy format` warning, or when archiving a plan, run the project's memory-retro skill.

**C — `kit-assets/AGENTS.md:37`** tail: `… → commit together; agents record what they learn per the MEMORY-FIRST RULE (\`advisor\` returns its entries for the main session to write).`

**D — agent onboarding step 1** (each agent, own name): `Follow the MEMORY-FIRST RULE in AGENTS.md: read \`.agents/memory/<agent>/MEMORY.md\` (index), grep \`.agents/memory/*/\` keywords/descriptions for the task, open ≤ 5 matching entries, verify named paths/symbols.`
**E — agent "append" step** (each agent except `advisor` and `scout`): `Record new gotchas as one \`.agents/memory/<agent>/<slug>.md\` entry each (update an existing entry first), then run \`node {{scriptsDir}}/build-memory-index.mjs\`.`
For **planner** only, E ends instead: `… then state in your report that \`node {{scriptsDir}}/build-memory-index.mjs\` must be rerun (you have no Bash).`
For **advisor** only, E is replaced by E-advisor (Claude `advisor.md` workflow step 5; the Codex
`advisor.toml` step 5 reads the same without backticks/bold — it is NOT told to write or run a script):

> Do not write memory yourself. When you learn a durable architectural insight, end your report with a "Memory for the main session" section holding, verbatim, the complete entry: path `.agents/memory/advisor/<slug>.md`, frontmatter (`name`, `description`, `type`, `keywords`, `updated`) and body. Prefer updating an existing entry (give its path and full new text) over a new one; name any entry to delete. The main session writes it and rebuilds the index; if your caller is another agent, ask it to pass the section up unchanged.

**F — advisor hard rule** (replaces the "Read-only. Never edit…" bullet's "The only file you ever
write is your own …" sentence; Claude and Codex, Codex in plain text):

> You write no files at all, your own memory included, and never use a shell command to create, edit or delete one; return memory entries in your report instead.

The rest of that bullet is unchanged (the Claude copy keeps its closing "If a change is warranted…" sentence).

For **scout** (no memory of its own): add D as a read-only recall step, no E.

## Steps

- [ ] Replace `kit-assets/.agents/memory/_seed.md` with the exact empty-index render:
  `# {{agentName}} — Agent Memory`, blank, the `MEMORY_INDEX_MARKER` line from phase 01, blank,
  `_(no entries yet)_`, trailing `\n`. It MUST equal `renderMemoryIndex(agent, [])` byte for byte.
- [ ] `kit-assets/AGENTS.md`: apply wording A (`:27`), B (`:29`), C (`:37`).
- [ ] `kit-assets/plans/README.md:114`: rewrite to "…run a **memory retro** (memory-retro
  skill) on the executing agents' `.agents/memory/<agent>/` entries — delete entries that only
  mattered during execution, promote durable facts to `docs/`, rerun `build-memory-index.mjs`,
  and confirm `node scripts/validate-structure.mjs` reports no memory warnings."
- [ ] Rewrite `kit-assets/skills/memory-retro/SKILL.md` per-file: description mentions
  `.agents/memory/<agent>/` entries + `legacy format` warning trigger; procedure walks **entry by
  entry** with the same 5 fates (delete-stale / delete-recorded / promote / keep / merge — merge =
  fold into one file, delete the other); adds a **Migrating a legacy MEMORY.md** section (each
  bullet → one fate; kept bullets become `<slug>.md` with flat frontmatter; finally overwrite
  `MEMORY.md` with the marker header and run `build-memory-index.mjs`); invalidation sweep becomes
  `grep -rl <old> .agents/memory/`; for `advisor`, the skill says the agent
  returns every resulting write/delete verbatim and the main session applies them; finish = `validate-structure.mjs` shows no memory WARN/error.
- [ ] Claude agent assets: `kit-assets/.claude/agents/advisor.md` (`:12` D, `:23` E-advisor,
  `:33` F),
  `docs-writer.md` (`:11`, `:23`), `planner.md` (`:12`, `:23`, `:66` unchanged scope wording),
  `scout.md` (add D) — apply D/E.
- [ ] Remove the `{{memoryFrontmatter}}` token from line 4 of
  `kit-assets/.claude/agents/{docs-writer,planner,advisor}.md` (→ `model: {{model}}`).
- [ ] In the same edit session, `src/scaffold/shared/kit-setup.ts`: delete
  `agentMemoryFrontmatter` (`:89-91`) and the three `memoryFrontmatter:` params (`:359`, `:369`,
  `:381`); update the `AgentDef.memory` doc comment (`:24`) to "Whether to seed the
  `.agents/memory/<name>/MEMORY.md` index on first run."
- [ ] Codex assets: `kit-assets/.codex/agents/dev.toml` (`:9`, `:21`), `docs-writer.toml`
  (`:9`, `:21`), `planner.toml` (`:9`, `:20`), `advisor.toml` (`:10` D, `:21` E-advisor,
  `:31` F; leave `sandbox_mode` at `:3` alone), `scout.toml` (add D) — apply D/E (plain text, no backticks, matching file style).
- [ ] `src/scaffold/react-vite/templates/kit-setup.ts`: dev agent — delete `memory: project`
  (`:356`), apply D (`:363`) and E (`:375`); test-writer — delete `memory: project` (`:395`),
  apply D (`:402`) and E (`:412`).
- [ ] `src/scaffold/chrome-extension/templates/kit-setup.ts`: delete `memory: project`
  (`:252`), apply D (`:259`) and E (`:271`).
- [ ] Kit-only skeletons: apply D to `src/scaffold/kit-only/templates/react-vite-skeleton.ts:73`,
  `generic-skeleton.ts:54`, `chrome-extension-skeleton.ts:73` (add E where the skeleton has an
  append step).
- [ ] `test/validator-selftest.test.ts:105`: delete the `memory: project` line from the
  test-writer fixture.
- [ ] **Main thread, not the dev subagent:** edit the dogfood live input `.claude/agents/dev.md` —
  delete `memory: project` (`:5`), apply D (`:12`) and E (`:24`, `{{scriptsDir}}` → `.beaver/scripts`).
  Then remove the now-unused native-memory dir `.claude/agent-memory/` if present: `rmdir` its
  four children first (`advisor`, `dev`, `docs-writer`, `planner`), each only if empty, then the
  parent. Plain `rmdir` only, never recursive; if anything is not empty, stop and report.
- [ ] Regenerate: `npx tsx test/helpers/regen-dogfood.ts`; then `--check` must show zero drift.
- [ ] Update snapshots: `npx vitest run -u test/filemap-snapshots.test.ts`; review the `.snap`
  diff — only seed `MEMORY.md` contents, AGENTS.md memory paragraphs, plans/README line,
  memory-retro skill, agent onboarding lines, and removed `memory: project` lines may change.

## Verify

- `npm run typecheck`, `npm run build`, `npm test` all green.
- `npx tsx test/helpers/regen-dogfood.ts --check` → zero drift.
- `grep -rn "memory: project" src kit-assets test .claude` → no hits (snapshots included).
- `grep -rn "memoryFrontmatter" src kit-assets` → no hits.
- Rendered advisor has no write tools: `grep -n "^tools:" .claude/agents/advisor.md` → one line, and
  `grep -nE "^tools:.*\b(Write|Edit)\b" .claude/agents/advisor.md` → no hits (`TodoWrite` is fine).
- `grep -rn "only file you ever write" kit-assets .claude/agents .codex/agents` → no hits;
  `grep -n "build-memory-index" kit-assets/.claude/agents/advisor.md kit-assets/.codex/agents/advisor.toml` → no hits.
- `grep -rln "MEMORY-FIRST" kit-assets/AGENTS.md AGENTS.md kit-assets/.claude/agents kit-assets/.codex/agents` lists all of them.
- Validator self-test LF/CRLF blocks pass with the new seed (proves seed == empty render; no
  `legacy format` WARN for freshly scaffolded output).
- `node .beaver/scripts/validate-structure.mjs` still exits 0 (dogfood memory stays legacy until phase 03).

## Notes / risks

- **Why step 13 is main-thread:** `.claude/agents/dev.md` is a bespoke *input* read by
  `test/helpers/beaver-params.ts:40`, not a rendered asset, and `dev`'s writeScope has no
  `.claude/` prefix — the guard denies it. Skipping it makes the golden test still pass (it's
  identity-rendered) but leaves beaver's own dev agent on the old protocol.
- **Leftover-token trap** (planner memory): removing `{{memoryFrontmatter}}` from assets and its
  params from `kit-setup.ts` must land together — keep them in this one phase.
- `.agents/**` is excluded from the regen set (`test/helpers/beaver-params.ts:49-53`), so the
  dogfood memory dirs are NOT rewritten by regen — phase 03 migrates them. The `.agents/skills/`
  twins are not rewritten either and no phase here touches them (out of scope, 00-overview §Non-goals).
- **Rendered vs live in the dogfood:** regen renders `AGENTS.md`, `.beaver/plans/README.md`,
  `.claude/agents/{advisor,docs-writer,planner,scout}.md`, all `.codex/agents/*.toml` (including
  `dev.toml`), and `.claude/skills/beaver-{docs,memory-retro}/SKILL.md` — edit only their
  `kit-assets/` sources. Live inputs, never rewritten: `.claude/agents/dev.md`,
  `.claude/skills/beaver-conventions/SKILL.md`, `test/helpers/beaver-sections.md`; of these only
  `dev.md` needs an edit here (step 13).
- backend-fullstack phases 06/08 will add new dev-agent templates after this phase; they must
  copy wording D/E from the react-vite template (see 00-overview §Sequencing).
