---
phase: 04
title: Specs, memory, backlog, close
status: done
depends_on: [03]
---

**Owners:** `docs-writer`, `dev`, **[main]**.

## Goal

Docs, memory and backlog describe what ships, with honest limits, and backlog/0024 is resolved.

## Steps

- [x] **[docs-writer]** `security-hardening.spec.en.md`: rewrite "Command Rules", "Network Egress", "Audit Log" and "Known limits": two layers, 13 Read
  rules and why dev/test are readable and staging is not, PowerShell twins, hook rules (D2-D5), known misses, failure/version table, recovery (D8),
  measured cost, rerun overwrite. Sandbox: off by default, macOS/Linux/WSL2 only, `denyRead` does not stop the Read tool, `credentials` affects
  sandboxed Bash only; its globs stay broad and inert, and would apply if a user enables it. Keep "What This Is NOT" and the comparison table, updated.
- [x] **[docs-writer]** Same file: replace stale claims ("No `Read(...)` deny rule exists", "No test now executes", "Only write-scope denials",
  the Tracking paragraph, single-source wording: settings + core lists, kept equal by a test). Add Related Files. Correct "weaker" rows; keep curl as ask.
- [x] **[docs-writer]** `beaver-kit.spec.en.md`: rows for `.beaver/scripts/command-guard-core.mjs`, the missing
  `.beaver/scripts/audit-log.mjs`, and `.claude/scripts/command-guard.mjs`; Related Files. In "Hard boundary <=> no Bash" add one sentence: command-guard does
  not change it and does not check write scope (the 0014 decision against relying on regex over Bash stands).
- [x] **[docs-writer]** Archived references: `.beaver/plans/memory-per-file/` (beaver-kit, Agent Memory Lifecycle) and
  `.beaver/plans/remove-codex/` (security-hardening, 2 places) become `.beaver/plans/.archive/...`. Bump `updated`, run build-docs-index and lint-docs-frontmatter.
- [x] **[dev]** Backlog: 0024 `status: resolved` with a `## Resolution` section (two layers, tests, onFailure outcome, remaining misses; the sandbox answer from docs)
  and `source:` to `plans/.archive/remove-codex/...`; 0023 `source:` and its Tried line to `plans/.archive/memory-per-file/`. File 0025 from 00-overview.
- [x] **[dev]** Memory: own entries only; add one gotcha only if something new was learned; run `node .beaver/scripts/build-memory-index.mjs`.
- [x] **[main]** Advisor memory (ask `advisor` for the text): `kit-shared-seam` and `provider-root-discovery-constraint` say agent-guard is the only adapter in
  `.claude/scripts/`. Re-run the memory index. Tick docs-writer's steps.
- [x] **[main]** `README.md`: short 3.0.0 note: kit denies secret reads and dangerous git in both shells; `--ai` rerun overwrites `.claude/settings.json`, so keep personal
  rules in `settings.local.json`. No version change.
- [x] **[main]** Packed smoke: pack into the scratchpad, install, run `--ai` Generic in an empty dir with the scripted-keys approach of plan remove-codex: 33 files, validators
  exit 0. Feed one deny and one allow payload **from a Node script file** to its `command-guard.mjs`; check the audit line.

## Verify

- typecheck, build exit 0; `npm test` **139 / 12**; regen `--check` **25/0/0/0**; pack **30**; validate-structure, validate-plans, lint-docs-frontmatter exit 0.
- Search `plans/(memory-per-file|remove-codex)` outside `.archive/` with the Grep tool: hits only inside this plan.
- Search the specs for `No test now executes`, `No .Read`, `never sets` : no stale claim left (the `sandbox.enabled` statement may stay).
- `package.json` still 3.0.0; `.claude/settings.local.json` unchanged.

## Notes / risks

- docs-writer marks everything still from a docs summary as unverified; it does not upgrade it to fact.
- Files under `.archive/` are history: do not edit them.
- Rollback: revert this commit; no runtime effect.

Commit (human): `docs: describe command-guard, close backlog 0024`

## Completion handoff

Deviations (2026-11-29): the final advisor review found option-handling and parsing defects in the core (cat -A .env allowed,
rg -t ts ".env" denied, cmd //c, positional powershell, ${x:-$(..)}, arithmetic << ). Fixed in the core with matrix rows only
(still 139/12), regenerated; independent checks: 322 hand rows, 60000 fuzz strings, 100 KB worst 27 ms, 523 real commands from this
project's transcripts with no false denial. The fixed core was not denied-tested in a live session. Backlog 0026 added (user approved).
Packed smoke: 33 files, validators exit 0, registered hook denied git push and Get-Content .env, allowed benign calls, log without
command text. Phases 03 and 04 were committed late: the human could not commit in between.

All phases done - this plan is ready to close. To finish:
1. Stage the changes, one commit per phase (messages at the end of each phase file).
2. Commit, from a terminal outside Claude Code.
3. Run a memory retro (`beaver-memory-retro`) on dev, docs-writer and planner.
4. Archive: `git mv .beaver/plans/claude-command-guard/ .beaver/plans/.archive/claude-command-guard/`
5. Commit the move: `chore: archive plan claude-command-guard`. Point the `source:` of backlog 0025 at the archive path.
6. Resume `plans/backend-fullstack/`.
