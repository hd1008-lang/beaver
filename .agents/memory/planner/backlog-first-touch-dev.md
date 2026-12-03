---
name: backlog-first-touch-dev
description: Planner cannot write .beaver/backlog/ (guard denies); put the verbatim entry in 00-overview and give dev a step to file it
type: gotcha
keywords: [backlog, guard, first-touch, dev, follow-up]
updated: 2026-11-29
---

The guard denies planner writes to `.beaver/backlog/` (confirmed live 2026-07-05), although planner's hard rules require follow-ups to be filed there.

**How to apply:** record the verbatim entry content and back-link line in `00-overview.md` as a "first touch" dev task, and delegate its creation to `dev` in a phase step. It must exist before the plan is archived, including anything marked "FLAG for docs-writer": prose in archived plans is invisible to future agents.
