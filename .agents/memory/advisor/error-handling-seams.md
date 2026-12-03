---
name: error-handling-seams
description: Global catch layer is done (handleFatal in src/index.ts); hangs never throw, so no catch helps and a prompt watchdog only masks the bug
type: gotcha
keywords: [error-handling, handlefatal, watchdog, hang, exitprompterror, sigint]
updated: 2026-11-29
---

Current seams:
- `src/index.ts`: `handleFatal` is used by both try/catch blocks (`--ai` and menu), by
  `main().catch`, and by the `unhandledRejection` / `uncaughtException` handlers.
  `ExitPromptError` (Ctrl+C) exits 0 silently; everything else prints red and exits 1.
- `src/scaffold/errors.ts`: `ScaffoldError` + `isNodeError`. The four orchestrators
  (`react-vite`, `chrome-extension`, `backend`, `kit-only` under `src/scaffold/`) classify
  ScaffoldError / Node error / unknown in their own try/catch.
- No SIGINT handler, on purpose: it conflicts with Inquirer's Ctrl+C handling
  (`.beaver/plans/.archive/global-error-catch/00-overview.md`, Non-goals).

**Why:** a stuck `select` or an infinite prompt loop never throws, it awaits forever. No
try/catch or process handler can catch it. Crash handling and anti-hang are separate mechanisms.

**How to apply:** treat anti-hang requests separately from catch-layer requests. A prompt
watchdog masks the Windows TTY bug, it does not fix it, and it has no single chokepoint until
the `selectFromMenu` copies are shared. Open work: `backlog/0009` (watchdog, dedup, Windows)
and `backlog/0010` (missing error-handling spec). See [[menu-prompt-duplication]].
