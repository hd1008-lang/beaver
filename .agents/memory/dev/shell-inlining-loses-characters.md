---
name: shell-inlining-loses-characters
description: Inlining code or asset text via node -e or a Git Bash heredoc corrupts backslashes, $(...) and non-ASCII such as the em dash; use Write/Edit.
type: gotcha
keywords: [bash, heredoc, backslash, em-dash, node-e, write]
updated: 2026-11-29
---
Passing JS/TS or asset content through `node -e "..."` lets bash interpret `$(...)`, backticks and backslash escapes before node sees them (silent truncation or line-by-line errors). Patching or generating assets through a Git Bash heredoc loses backslashes and characters such as the em dash.

**How to apply:** write a real file with the Write tool (throwaway scripts under `test/`, see [[throwaway-scripts-under-test]]) and patch assets with Edit/Write, never shell redirection or inlined `node -e`.
