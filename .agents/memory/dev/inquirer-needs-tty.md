---
name: inquirer-needs-tty
description: Drive @inquirer/prompts via spawn with open stdin, waiting for each prompt before sending a key; an all-at-once pipe hits EOF and exits silently.
type: gotcha
keywords: [inquirer, tty, stdin, spawn, walkthrough, verification]
updated: 2026-11-29
---
`select` / `input` from `@inquirer/prompts` read raw key events. Piping all keys at once (`printf '\x1b[B\r...'`) works for the first `select()`, but once stdin reaches EOF the next prompt throws `ExitPromptError`. `handleFatal` in `src/index.ts` swallows it, so the run exits 0 with no output instead of completing.

**What works (verified 2026-11-29):** a Node script using `child_process.spawn` with piped stdin that keeps stdin open, waits until each prompt's text appears in stdout, then writes keys one at a time (about 400 ms wait, 150 ms between keys; `\x1b[B` = down, `\r` = Enter). This drove the built dist's full `--ai` flow (4 prompts: input, input, select, input): exit 0, 31 files for all three project types (measured 2026-11-29). It covered the kit-only flow only, not real-terminal rendering.

**Alternative:** a throwaway render script for hand-built choices (e.g. `menuDatabase`'s disabled-row shape) plus a compile-time `Equal<T, U>` assertion file checked by `tsc --noEmit` for cart-type narrowing.

**How to apply:** never claim a TTY walkthrough that was not actually done; state what was and was not covered.
