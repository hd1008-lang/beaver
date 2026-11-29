---
name: spec-gap-handling
description: Infra-only work with no feature spec is plannable on the brief alone; flag the gap as a backlog entry for docs-writer
type: decision
keywords: [spec, spec-gap, docs-writer, backlog, infra]
updated: 2026-11-29
---

Do not block a plan on a missing or incomplete spec: infra-only work with no `.beaver/docs/features/` spec is planner-executable on the brief alone. Flag the gap as a `NNNN-*-spec.md` backlog entry for docs-writer (filed by `dev`, see [[backlog-first-touch-dev]]).

**Conflict to respect:** step 3 of the onboarding protocol in `.claude/agents/planner.md` says to STOP when no relevant spec exists. The agent definition wins for feature work; this entry is the infra-only exception.
