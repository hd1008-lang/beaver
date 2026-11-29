---
name: check-prewritten-phase-deliverables
description: Before executing a pending phase, check whether its deliverables already exist from an interrupted session; rerun its Verify steps first.
type: feedback
keywords: [phase, pending, resume, git-status, verify]
updated: 2026-11-29
---
A phase tracker can say `pending, 0/N` while its work was already written by an interrupted session (seen with plans/assets-and-tests phase 07, now in `.beaver/plans/.archive/assets-and-tests/`).

**How to apply:** run `git status` and Glob the phase's target paths first. If the files exist, rerun the phase's own Verify steps rather than re-implementing.
