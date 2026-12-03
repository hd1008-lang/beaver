---
name: menu-prompt-duplication
description: selectFromMenu is copy-pasted in 5 flow files; check every copy and the kit-only prompt order before concluding on a prompt bug
type: gotcha
keywords: [selectfrommenu, inquirer, prompt, windows, arrow-keys, kit-only]
updated: 2026-11-29
---

`selectFromMenu` is duplicated, not shared: `src/options/{react-vite,chrome-extension,backend,
fullstack,kit-only}/index.ts`. The kit-only copy is the only one without a trailing
`new Separator()`. Three places bypass it and call `select` directly: the top-level menu
(`src/options/index.ts`) and the database menus in backend and fullstack (these must render
disabled rows, which `selectFromMenu` drops). `backlog/0009` (open) lists only two copies.

Prompt order differs too:
- The other four flows: ONE `input` (project name), then selects.
- `flowKitOnly`: TWO consecutive `input`s (target directory with default "." and async
  validate, then project name), then one `select` (project type), then an `input` (description).

**Why:** a Windows report (arrow keys dead at the kit-only "Project type" `select`) points at
the input -> input -> select transition, since react-vite selects work. Nothing in `src/` touches
stdin or raw mode, so our own stdin code is not the cause. The inquirer / Windows TTY
explanation is still a hypothesis: `backlog/0009` asks for a reproduction.

**How to apply:** for any inquirer/stdin/raw-mode issue, compare all copies and both prompt
orders, and validate a fix on the kit-only path. Candidate fixes are an inquirer version bump or
prompt sequencing. Sharing one `selectFromMenu` would also remove "fixed in one flow, not the
other" bugs. See [[error-handling-seams]].
