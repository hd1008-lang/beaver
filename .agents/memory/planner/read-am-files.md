---
name: read-am-files
description: Read git-status AM files before editing or planning around them; the working tree may differ from what was staged
type: gotcha
keywords: [git-status, staged, working-tree]
updated: 2026-11-29
---

Git status `AM` means added to the index, then modified in the working tree, so content may not match what was staged. Read the file; never assume content from git status alone.
