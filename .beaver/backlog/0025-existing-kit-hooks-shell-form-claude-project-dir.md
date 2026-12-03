---
id: "0025"
title: "Existing kit hooks use shell-form $CLAUDE_PROJECT_DIR"
status: open
source: plans/.archive/claude-command-guard/03-hook-activation.md
severity: medium
created: 2026-11-29
---

## Symptom

`kit-assets/.claude/settings.json` runs agent-guard and the docs reminder in shell form with `"$CLAUDE_PROJECT_DIR/..."`. Per a docs summary (unverified), on Windows without Git Bash hooks run in PowerShell, where that variable is empty: node cannot find the script, exits 1, and the write-scope guard fails open silently. The reminder also needs `bash`.

## Tried

Nothing; found by reading while planning command-guard, which uses exec form.

## Why parked

Out of scope; changing it alters the write guard's failure behaviour.

## Suggested direction

Reproduce on Windows without Git Bash (human), then move agent-guard to exec form; decide `onFailure`; resolve its audit path from the script location as command-guard does.
