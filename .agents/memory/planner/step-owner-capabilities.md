---
name: step-owner-capabilities
description: Check every step's owner against tools AND writeScope; some steps only the main session or dev can do
type: gotcha
keywords: [owner, tools, writescope, bash, checkbox, claude-agents, main-session]
updated: 2026-11-29
---

Check each step's owner against both its tools and its `writeScope`, and assign exceptions explicitly:

- `planner` has no Bash: it cannot run generators or delete files.
- `advisor` is read-only and `docs-writer` is scoped to `.beaver/docs/`: neither can tick plan checkboxes.
- `dev` cannot write `.claude/`: the bespoke dogfood input `.claude/agents/dev.md` (read by `test/helpers/beaver-params.ts`) needs a main-session step.
