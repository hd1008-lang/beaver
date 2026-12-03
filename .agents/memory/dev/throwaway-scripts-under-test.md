---
name: throwaway-scripts-under-test
description: Write throwaway scripts as real .mjs/.ts files under test/ (dev scope), never node -e or heredocs; python3 is broken; no snapshot write under CI=1.
type: gotcha
keywords: [throwaway, script, tsx, writescope, python, heredoc, backslash, snapshot]
updated: 2026-12-03
---
- Scratchpad/OS-temp dirs and top-level `scripts/` are outside dev's writeScope (the guard checks absolute paths too, and Write/Edit are blocked outside the repo). Write `test/tmp-*.mjs` / `.ts` (or under `test/helpers/`), run with `node` or `npx tsx`, then delete via Bash `rm`.
- Never inline code or asset text via `node -e` or a Git Bash heredoc: bash eats `$(...)`, backticks and backslashes (halved) and non-ASCII such as the em dash. Use Write/Edit for scripts and templates.
- `python3` on this Windows box is a broken Microsoft Store stub; use a real `.mjs` file.
- `npx tsx <file>.ts` resolves the `@src/*` / `@utils/*` aliases from `tsconfig.json`; vitest has its own `resolve.alias` in `vitest.config.ts`.
- A new vitest snapshot file is not written under `CI=1`: run `npx vitest run <file>` once without it, then verify with `CI=1`.
