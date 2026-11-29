---
name: throwaway-scripts-under-test
description: Write throwaway verification scripts as real .mjs/.ts files under test/ (in dev scope) and run with node or tsx; python3 is broken on this box.
type: gotcha
keywords: [throwaway, script, tsx, writescope, python, aliases]
updated: 2026-11-29
---
- The scratchpad / OS-temp dir and top-level `scripts/` are outside dev's writeScope (the guard checks absolute paths too). Write `test/tmp-*.mjs` / `.ts` (in scope), run with `node` or `npx tsx`, then delete via Bash `rm`.
- `python3` on this Windows box is broken (Microsoft Store alias stub). Use `node` with a real `.mjs` file.
- `npx tsx <file>.ts` does resolve the `@src/*` / `@utils/*` aliases from `tsconfig.json`; vitest has its own `resolve.alias` in `vitest.config.ts`. Confirmed 2026-07-05 running `test/helpers/scaffold-fixture.ts` standalone.
