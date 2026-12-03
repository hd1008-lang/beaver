---
name: go-fixture-run-traps-windows
description: Running Go fixtures on this Windows box: Defender may delete a linked server exe, a dir named con breaks go vet, Ctrl-Break tests shutdown.
type: gotcha
keywords: [go, windows, defender, fixture, con, shutdown, signal]
updated: 2026-12-01
---

- Defender (`Behavior:Win32/DefenseEvasion.A!ml`, false positive) deleted a freshly built server exe and blocked rebuilds; `go build -ldflags="-s -w" -o <name>.exe` linked a binary that was not flagged. Do not touch Defender settings; report it.
- A fixture directory literally named `con` cannot be the cwd for `go vet` on Windows (fork/exec "directory name is invalid"); copy it to another folder name to check the build. The module path (`con-app`) is unaffected.
- `signal.NotifyContext` shutdown (exit 0) can be tested on Windows with a small Go helper that starts the server with `CREATE_NEW_PROCESS_GROUP` and calls `GenerateConsoleCtrlEvent(CTRL_BREAK_EVENT, pid)`; `kill -INT` does not reach a native exe.
- In Git Bash, `"...\\$n"` keeps a literal `$n` (the backslash escapes it); build Windows paths with `$(cygpath -w ...)`.
- A guard blocks shell reads of `.env` (even `sed -i`): pass test config through environment variables instead.
